// Concurrency checks that need a real Postgres server (PGlite has a single connection, so
// `npm run db:test` cannot prove them):
//
//   1. create_order: many sessions send the SAME idempotency key at once -> one order.
//   2. create_order: many sessions send different keys at once -> distinct, gapless references.
//   3. create_workshop_booking: same key at once -> one booking.
//   4. create_workshop_booking: more people than seats at once -> never overbooked.
//   5. Two refunds of the full amount at once on one order -> only one is accepted.
//   6. check_rate_limit: many hits at once -> exactly `max` are allowed.
//
// Each contended check opens one "holder" transaction that calls the function and stays open,
// waits until every other session is blocked on a lock (seen in pg_stat_activity), then commits.
// That proves the calls really overlapped instead of running one after the other.
//
//   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run db:concurrency
//
// Use a local stack (`supabase start`, migrations applied) or a throwaway staging project.
// It writes test rows (marked "QA concurrency") and deletes them at the end, but it does advance
// the yearly order-reference counter, so it refuses a non-local host unless
// DB_CONCURRENCY_ALLOW_REMOTE=1. NEVER run it against the production project.
//
// Without DATABASE_URL it prints SKIPPED and exits 0, so `npm run db:test` works anywhere.
import postgres from "postgres"

const url = process.env.DATABASE_URL
if (!url) {
  console.log(
    "\ndb-concurrency: SKIPPED (set DATABASE_URL to a local Supabase database to run the concurrency checks)"
  )
  process.exit(0)
}

const host = new URL(url).hostname
if (!["127.0.0.1", "localhost", "::1"].includes(host) && process.env.DB_CONCURRENCY_ALLOW_REMOTE !== "1") {
  console.error(`db-concurrency: refusing to run against ${host} (set DB_CONCURRENCY_ALLOW_REMOTE=1 for a staging project)`)
  process.exit(1)
}

// The public form and the booking page call these functions with the service role.
const ROLE = process.env.DB_CONCURRENCY_ROLE ?? "service_role"
const APP = "ml-concurrency"
const N = 12

const ID = {
  wilaya: 99,
  company: "c0c00000-0000-4000-8000-0000000000c1",
  category: "c0c00000-0000-4000-8000-0000000000c2",
  product: "c0c00000-0000-4000-8000-0000000000c3",
  workshop: "c0c00000-0000-4000-8000-0000000000c4",
  seatsWorkshop: "c0c00000-0000-4000-8000-0000000000c5",
  refundOrder: "c0c00000-0000-4000-8000-0000000000c6",
}
const RUN = Date.now().toString(36)
const PHONE_PREFIX = "05599" // test phones: 05599xxxxx

const monitor = postgres(url, { max: 2, onnotice: () => {}, connection: { application_name: `${APP}-monitor` } })

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const settle = (promise) =>
  promise.then(
    (value) => ({ ok: true, value }),
    (error) => ({ ok: false, code: error.message })
  )

let failures = 0
function check(condition, label, detail = "") {
  console.log(`${condition ? "ok" : "not ok"} - ${label}${condition || !detail ? "" : `\n  # ${detail}`}`)
  if (!condition) failures += 1
}

async function asCaller(sql) {
  if (ROLE) await sql.unsafe(`set local role ${ROLE}`)
}

async function waitForBlocked(count, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    // Raced with the deadline: on a server that queues whole transactions (not real Postgres)
    // this query would wait for the holder, which waits for us.
    const n = await Promise.race([
      monitor`select count(*)::int as n from pg_stat_activity
              where application_name = ${APP} and wait_event_type = 'Lock'`.then(([row]) => row.n),
      sleep(Math.max(deadline - Date.now(), 0)).then(() => 0),
    ])
    if (n >= count) return n
    if (Date.now() > deadline) return n
    await sleep(50)
  }
}

// One holder transaction runs call(0) and stays open; `others` sessions run call(1..others)
// while it holds its locks. Returns [holder, ...others] results, and how many were seen blocked.
async function contended(others, call) {
  const sessions = Array.from({ length: others + 1 }, () =>
    postgres(url, { max: 1, onnotice: () => {}, connection: { application_name: APP } })
  )
  try {
    let release
    const gate = new Promise((resolve) => (release = resolve))
    let holderDone
    const holderCalled = new Promise((resolve) => (holderDone = resolve))

    const holder = settle(
      sessions[0].begin(async (sql) => {
        await asCaller(sql)
        try {
          return await call(sql, 0)
        } finally {
          holderDone()
          await gate // keep the transaction, and its locks, open
        }
      })
    )
    await holderCalled

    const rest = sessions.slice(1).map((session, i) =>
      settle(
        session.begin(async (sql) => {
          await asCaller(sql)
          return call(sql, i + 1)
        })
      )
    )
    const blocked = await waitForBlocked(others)
    release()
    return { results: [await holder, ...(await Promise.all(rest))], blocked }
  } finally {
    await Promise.all(sessions.map((s) => s.end({ timeout: 5 })))
  }
}

// ---------------------------------------------------------------------------------------------
// Fixture
// ---------------------------------------------------------------------------------------------
async function setup() {
  const [settings] = await monitor`select orders_open from public.settings where id`
  await monitor.begin(async (sql) => {
    await sql`update public.settings set orders_open = true where id`
    await sql`insert into public.wilayas (code, name_ar) values (${ID.wilaya}, 'QA concurrency')
              on conflict (code) do nothing`
    await sql`insert into public.delivery_companies (id, name, is_default, sort_order)
              values (${ID.company}, 'QA concurrency', false, 9999)`
    await sql`insert into public.delivery_rates (company_id, wilaya_code, home_fee, office_fee)
              values (${ID.company}, ${ID.wilaya}, 700, 400)`
    await sql`insert into public.categories (id, name) values (${ID.category}, 'QA concurrency')`
    await sql`insert into public.products (id, category_id, name, base_price, prep_days)
              values (${ID.product}, ${ID.category}, 'QA concurrency', 2000, 5)`
    await sql`insert into public.workshops (id, title, starts_at, seats, price_per_seat, is_public)
              values (${ID.workshop}, 'QA concurrency', now() + interval '30 days', 50, 3000, true),
                     (${ID.seatsWorkshop}, 'QA concurrency seats', now() + interval '30 days', 3, 3000, true)`
    await sql`insert into public.orders (id, customer_name, customer_phone, delivery_fee)
              values (${ID.refundOrder}, 'QA concurrency', ${PHONE_PREFIX + "00000"}, 1000)`
    await sql`insert into public.payments (order_id, kind, method, amount)
              values (${ID.refundOrder}, 'deposit', 'ccp', 1000)`
  })
  return settings
}

async function cleanup(settings) {
  await monitor.begin(async (sql) => {
    const orders = sql`select id from public.orders where customer_name = 'QA concurrency'`
    const bookings = sql`select id from public.workshop_bookings
                         where workshop_id in (${ID.workshop}, ${ID.seatsWorkshop})`
    await sql`delete from public.payments where order_id in (${orders}) or workshop_booking_id in (${bookings})`
    await sql`delete from public.order_events where workshop_booking_id in (${bookings})`
    await sql`delete from public.workshop_bookings where workshop_id in (${ID.workshop}, ${ID.seatsWorkshop})`
    await sql`delete from public.workshops where id in (${ID.workshop}, ${ID.seatsWorkshop})`
    await sql`delete from public.orders where customer_name = 'QA concurrency'`
    await sql`delete from public.customers where phone like ${PHONE_PREFIX + "%"}`
    await sql`delete from public.products where id = ${ID.product}`
    await sql`delete from public.categories where id = ${ID.category}`
    await sql`delete from public.delivery_companies where id = ${ID.company}`
    await sql`delete from public.wilayas where code = ${ID.wilaya} and name_ar = 'QA concurrency'`
    await sql`delete from public.rate_limits where key like ${`qa-concurrency:${RUN}:%`}`
    if (settings) await sql`update public.settings set orders_open = ${settings.orders_open} where id`
  })
}

const orderPayload = (key, i) => ({
  idempotency_key: key,
  customer: { name: "QA concurrency", phone: PHONE_PREFIX + String(i).padStart(5, "0") },
  delivery: { wilaya_code: ID.wilaya, type: "office" },
  items: [{ product_id: ID.product, qty: 1, option_ids: [] }],
})

const bookingPayload = (key, workshopId, i) => ({
  idempotency_key: key,
  workshop_id: workshopId,
  customer: { name: "QA concurrency", phone: PHONE_PREFIX + String(100 + i).padStart(5, "0") },
  seats: 1,
})

const createOrder = (sql, payload) =>
  sql`select public.create_order(${payload}::jsonb) as r`.then(([row]) => row.r)
const createBooking = (sql, payload) =>
  sql`select public.create_workshop_booking(${payload}::jsonb) as r`.then(([row]) => row.r)

// ---------------------------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------------------------
async function sameKeyOrder() {
  const key = `qa-concurrency-${RUN}-order`
  const { results, blocked } = await contended(N - 1, (sql) => createOrder(sql, orderPayload(key, 1)))
  check(blocked >= N - 1, `create_order: ${N - 1} sessions were blocked behind the first (saw ${blocked})`)
  check(results.every((r) => r.ok), "create_order: every concurrent call with one key succeeded",
    JSON.stringify(results.filter((r) => !r.ok)))
  const ids = new Set(results.filter((r) => r.ok).map((r) => r.value.order_id))
  check(ids.size === 1, `create_order: all ${N} calls returned the same order (got ${ids.size})`)
  check(results.filter((r) => r.ok && r.value.duplicate).length === N - 1,
    `create_order: ${N - 1} calls were answered as duplicates`)
  const [{ n, events }] = await monitor`
    select (select count(*)::int from public.orders o where o.idempotency_key = ${key}) as n,
           (select count(*)::int from public.order_events e
             join public.orders o on o.id = e.order_id
             where o.idempotency_key = ${key} and e.type = 'created') as events`
  check(n === 1 && events === 1, `create_order: one order row and one "created" event (rows ${n}, events ${events})`)
}

async function distinctKeyOrders() {
  const { results } = await contended(N - 1, (sql, i) =>
    createOrder(sql, orderPayload(`qa-concurrency-${RUN}-distinct-${i}`, 10 + i))
  )
  check(results.every((r) => r.ok), `create_order: ${N} different orders at once all succeeded`,
    JSON.stringify(results.filter((r) => !r.ok)))
  const refs = results.filter((r) => r.ok).map((r) => r.value.ref)
  const numbers = refs.map((ref) => Number(ref.split("-").at(-1))).sort((a, b) => a - b)
  check(new Set(refs).size === N, `create_order: ${N} distinct references`)
  check(numbers.every((n, i) => i === 0 || n === numbers[i - 1] + 1),
    `create_order: references are gapless (${refs.sort().join(", ")})`)
}

async function sameKeyBooking() {
  const key = `qa-concurrency-${RUN}-booking`
  const { results, blocked } = await contended(N - 1, (sql) =>
    createBooking(sql, bookingPayload(key, ID.workshop, 1))
  )
  check(blocked >= N - 1, `create_workshop_booking: ${N - 1} sessions were blocked behind the first (saw ${blocked})`)
  const ids = new Set(results.filter((r) => r.ok).map((r) => r.value.booking_id))
  check(results.every((r) => r.ok) && ids.size === 1,
    `create_workshop_booking: all ${N} calls returned the same booking (got ${ids.size})`,
    JSON.stringify(results.filter((r) => !r.ok)))
  const [{ n }] = await monitor`select count(*)::int as n from public.workshop_bookings where idempotency_key = ${key}`
  check(n === 1, `create_workshop_booking: one booking row (got ${n})`)
}

async function seatsNeverOverbooked() {
  const people = 8
  const { results, blocked } = await contended(people - 1, (sql, i) =>
    createBooking(sql, bookingPayload(`qa-concurrency-${RUN}-seat-${i}`, ID.seatsWorkshop, 20 + i))
  )
  check(blocked >= people - 1, `bookings: ${people - 1} sessions queued on the workshop row (saw ${blocked})`)
  const accepted = results.filter((r) => r.ok).length
  const full = results.filter((r) => !r.ok && r.code === "ML_WORKSHOP_FULL").length
  check(accepted === 3 && full === people - 3,
    `bookings: ${people} people for 3 seats -> 3 accepted, ${people - 3} told it is full (got ${accepted} / ${full})`,
    JSON.stringify(results.filter((r) => !r.ok && r.code !== "ML_WORKSHOP_FULL")))
  const [{ seats }] = await monitor`
    select coalesce(sum(seats), 0)::int as seats from public.workshop_bookings
    where workshop_id = ${ID.seatsWorkshop} and not is_cancelled`
  check(seats === 3, `bookings: seats taken = 3 (got ${seats})`)
}

async function refundsRace() {
  const { results, blocked } = await contended(1, (sql) =>
    sql`insert into public.payments (order_id, kind, method, amount)
        values (${ID.refundOrder}, 'refund', 'ccp', 1000)`
  )
  check(blocked >= 1, `refunds: the second refund waited for the first (saw ${blocked})`)
  check(results[0].ok && !results[1].ok && results[1].code === "ML_REFUND_TOO_HIGH",
    "refunds: two full refunds at once -> the second is refused (ML_REFUND_TOO_HIGH)",
    JSON.stringify(results))
  const [{ paid }] = await monitor`
    select paid_net::int as paid from public.order_balances where order_id = ${ID.refundOrder}`
  check(paid === 0, `refunds: the order ends at paid_net 0, never below (got ${paid})`)
}

async function rateLimit() {
  const key = `qa-concurrency:${RUN}:rate`
  const sessions = Array.from({ length: 20 }, () => postgres(url, { max: 1, onnotice: () => {} }))
  try {
    const results = await Promise.all(
      sessions.map((s) =>
        s.begin(async (sql) => {
          await asCaller(sql)
          const [row] = await sql`select public.check_rate_limit(${key}, 5, interval '1 hour') as allowed`
          return row.allowed
        })
      )
    )
    const allowed = results.filter(Boolean).length
    check(allowed === 5, `check_rate_limit: 20 hits at once with max 5 -> exactly 5 allowed (got ${allowed})`)
  } finally {
    await Promise.all(sessions.map((s) => s.end({ timeout: 5 })))
  }
}

// ---------------------------------------------------------------------------------------------
console.log(`\ndb-concurrency against ${host} as ${ROLE || "the connecting role"}`)
let settings
try {
  settings = await setup()
  await sameKeyOrder()
  await distinctKeyOrders()
  await sameKeyBooking()
  await seatsNeverOverbooked()
  await refundsRace()
  await rateLimit()
} catch (error) {
  failures += 1
  console.error("db-concurrency crashed:", error)
} finally {
  try {
    await cleanup(settings)
  } catch (error) {
    console.error("cleanup failed (remove rows named 'QA concurrency' by hand):", error.message)
  }
  await monitor.end({ timeout: 5 })
}

console.log(failures ? `\nFAILED (${failures} check(s))` : "\nall concurrency checks passed")
process.exit(failures ? 1 : 0)
