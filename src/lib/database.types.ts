// Database types for supabase-js, written by hand from supabase/migrations in the format of
// `supabase gen types typescript`. Once a project is linked, regenerate and replace this file:
//   npx supabase gen types typescript --linked --schema public > src/lib/database.types.ts
// (the generated file will also list internal helper functions; only the callable ones are here).
// JSON payloads returned by the RPCs are typed in src/lib/rpc-types.ts.
//
// Money columns are integer DZD (Postgres bigint). PostgREST returns them as JSON numbers.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13"
  }
  public: {
    Tables: {
      admins: {
        Row: {
          created_at: string
          display_name: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          user_id?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          link_id: string | null
          link_kind: "none" | "offers" | "ready" | "category" | "product" | "workshop" | "photo"
          message: string
          starts_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          link_id?: string | null
          link_kind?: "none" | "offers" | "ready" | "category" | "product" | "workshop" | "photo"
          message: string
          starts_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          link_id?: string | null
          link_kind?: "none" | "offers" | "ready" | "category" | "product" | "workshop" | "photo"
          message?: string
          starts_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      bundle_items: {
        Row: {
          bundle_id: string
          product_id: string
          qty: number
          sort_order: number
        }
        Insert: {
          bundle_id: string
          product_id: string
          qty?: number
          sort_order?: number
        }
        Update: {
          bundle_id?: string
          product_id?: string
          qty?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "bundle_items_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bundle_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          code: number
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          code?: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      communes: {
        Row: {
          created_at: string
          id: number
          is_active: boolean
          name_ar: string
          name_latin: string | null
          wilaya_code: number
        }
        Insert: {
          created_at?: string
          id?: number
          is_active?: boolean
          name_ar: string
          name_latin?: string | null
          wilaya_code: number
        }
        Update: {
          created_at?: string
          id?: number
          is_active?: boolean
          name_ar?: string
          name_latin?: string | null
          wilaya_code?: number
        }
        Relationships: [
          {
            foreignKeyName: "communes_wilaya_code_fkey"
            columns: ["wilaya_code"]
            isOneToOne: false
            referencedRelation: "wilayas"
            referencedColumns: ["code"]
          },
        ]
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          kind: "percent" | "amount"
          max_uses: number | null
          min_subtotal: number
          once_per_phone: boolean
          starts_at: string
          updated_at: string
          value: number
        }
        Insert: {
          code: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          kind: "percent" | "amount"
          max_uses?: number | null
          min_subtotal?: number
          once_per_phone?: boolean
          starts_at?: string
          updated_at?: string
          value: number
        }
        Update: {
          code?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          kind?: "percent" | "amount"
          max_uses?: number | null
          min_subtotal?: number
          once_per_phone?: boolean
          starts_at?: string
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      customers: {
        Row: {
          blacklist_reason: string | null
          created_at: string
          id: string
          instagram: string | null
          is_blacklisted: boolean
          name: string | null
          notes: string | null
          phone: string
          updated_at: string
        }
        Insert: {
          blacklist_reason?: string | null
          created_at?: string
          id?: string
          instagram?: string | null
          is_blacklisted?: boolean
          name?: string | null
          notes?: string | null
          phone: string
          updated_at?: string
        }
        Update: {
          blacklist_reason?: string | null
          created_at?: string
          id?: string
          instagram?: string | null
          is_blacklisted?: boolean
          name?: string | null
          notes?: string | null
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      delivery_companies: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          name: string
          notes: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name: string
          notes?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name?: string
          notes?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      delivery_rates: {
        Row: {
          company_id: string
          home_enabled: boolean
          home_fee: number
          office_enabled: boolean
          office_fee: number
          updated_at: string
          wilaya_code: number
        }
        Insert: {
          company_id: string
          home_enabled?: boolean
          home_fee?: number
          office_enabled?: boolean
          office_fee?: number
          updated_at?: string
          wilaya_code: number
        }
        Update: {
          company_id?: string
          home_enabled?: boolean
          home_fee?: number
          office_enabled?: boolean
          office_fee?: number
          updated_at?: string
          wilaya_code?: number
        }
        Relationships: [
          {
            foreignKeyName: "delivery_rates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "delivery_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_rates_wilaya_code_fkey"
            columns: ["wilaya_code"]
            isOneToOne: false
            referencedRelation: "wilayas"
            referencedColumns: ["code"]
          },
        ]
      }
      expense_categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      expense_events: {
        Row: {
          actor: string | null
          created_at: string
          expense_id: string
          id: number
          new: Json | null
          old: Json | null
          type: string
        }
        Insert: {
          actor?: string | null
          created_at?: string
          expense_id: string
          id?: never
          new?: Json | null
          old?: Json | null
          type: string
        }
        Update: {
          actor?: string | null
          created_at?: string
          expense_id?: string
          id?: never
          new?: Json | null
          old?: Json | null
          type?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          created_by: string | null
          expense_date: string
          id: string
          note: string | null
          receipt_path: string | null
          supplier: string | null
          updated_at: string
          workshop_id: string | null
        }
        Insert: {
          amount: number
          category_id: string
          created_at?: string
          created_by?: string | null
          expense_date?: string
          id?: string
          note?: string | null
          receipt_path?: string | null
          supplier?: string | null
          updated_at?: string
          workshop_id?: string | null
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          created_by?: string | null
          expense_date?: string
          id?: string
          note?: string | null
          receipt_path?: string | null
          supplier?: string | null
          updated_at?: string
          workshop_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          body: string
          created_at: string
          id: string
          is_active: boolean
          key: string
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      order_attachments: {
        Row: {
          bucket: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          order_id: string
          storage_path: string
        }
        Insert: {
          bucket?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          note?: string | null
          order_id: string
          storage_path: string
        }
        Update: {
          bucket?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          order_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_attachments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_events: {
        Row: {
          actor: string | null
          created_at: string
          id: number
          new: Json | null
          old: Json | null
          order_id: string | null
          type: string
          workshop_booking_id: string | null
        }
        Insert: {
          actor?: string | null
          created_at?: string
          id?: never
          new?: Json | null
          old?: Json | null
          order_id?: string | null
          type: string
          workshop_booking_id?: string | null
        }
        Update: {
          actor?: string | null
          created_at?: string
          id?: never
          new?: Json | null
          old?: Json | null
          order_id?: string | null
          type?: string
          workshop_booking_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          category_id: string | null
          created_at: string
          id: string
          is_custom_quote: boolean
          line_total: number
          list_price_snapshot: number | null
          name_snapshot: string
          options_snapshot: Json
          order_id: string
          product_id: string | null
          promotion_name: string | null
          qty: number
          sort_order: number
          stock_taken: number
          unit_price_snapshot: number
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          id?: string
          is_custom_quote?: boolean
          line_total?: never
          list_price_snapshot?: number | null
          name_snapshot: string
          options_snapshot?: Json
          order_id: string
          product_id?: string | null
          promotion_name?: string | null
          qty: number
          sort_order?: number
          stock_taken?: number
          unit_price_snapshot?: number
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          id?: string
          is_custom_quote?: boolean
          line_total?: never
          list_price_snapshot?: number | null
          name_snapshot?: string
          options_snapshot?: Json
          order_id?: string
          product_id?: string | null
          promotion_name?: string | null
          qty?: number
          sort_order?: number
          stock_taken?: number
          unit_price_snapshot?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_ref_counters: {
        Row: {
          last_value: number
          year: number
        }
        Insert: {
          last_value: number
          year: number
        }
        Update: {
          last_value?: number
          year?: number
        }
        Relationships: []
      }
      orders: {
        Row: {
          address: string | null
          commune_id: number | null
          coupon_code: string | null
          coupon_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_instagram: string | null
          customer_name: string
          customer_phone: string
          delivered_at: string | null
          delivery_company_id: string | null
          delivery_fee: number
          delivery_type: Database["public"]["Enums"]["delivery_type"]
          deposit_required: number
          discount: number
          due_date: string | null
          event_date: string | null
          guest_count: number | null
          id: string
          idempotency_key: string | null
          internal_notes: string | null
          is_quote: boolean
          is_wedding: boolean
          notes: string | null
          photo_request: string | null
          ref: string
          review_token: string
          source: Database["public"]["Enums"]["order_source"]
          status: Database["public"]["Enums"]["order_status"]
          status_changed_at: string
          subtotal: number
          theme_notes: string | null
          total: number
          tracking_number: string | null
          updated_at: string
          wilaya_code: number | null
        }
        Insert: {
          address?: string | null
          commune_id?: number | null
          coupon_code?: string | null
          coupon_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_instagram?: string | null
          customer_name: string
          customer_phone: string
          delivered_at?: string | null
          delivery_company_id?: string | null
          delivery_fee?: number
          delivery_type?: Database["public"]["Enums"]["delivery_type"]
          deposit_required?: number
          discount?: number
          due_date?: string | null
          event_date?: string | null
          guest_count?: number | null
          id?: string
          idempotency_key?: string | null
          internal_notes?: string | null
          is_quote?: boolean
          is_wedding?: boolean
          notes?: string | null
          photo_request?: string | null
          /** Assigned by the database (ML-YYYY-NNNN) when omitted. */
          ref?: string
          review_token?: string
          source?: Database["public"]["Enums"]["order_source"]
          status?: Database["public"]["Enums"]["order_status"]
          status_changed_at?: string
          /** Recomputed by trigger from order_items; any value sent is ignored. */
          subtotal?: number
          theme_notes?: string | null
          /** Recomputed by trigger; any value sent is ignored. */
          total?: number
          tracking_number?: string | null
          updated_at?: string
          wilaya_code?: number | null
        }
        Update: {
          address?: string | null
          commune_id?: number | null
          coupon_code?: string | null
          coupon_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_instagram?: string | null
          customer_name?: string
          customer_phone?: string
          delivered_at?: string | null
          delivery_company_id?: string | null
          delivery_fee?: number
          delivery_type?: Database["public"]["Enums"]["delivery_type"]
          deposit_required?: number
          discount?: number
          due_date?: string | null
          event_date?: string | null
          guest_count?: number | null
          id?: string
          idempotency_key?: string | null
          internal_notes?: string | null
          is_quote?: boolean
          is_wedding?: boolean
          notes?: string | null
          photo_request?: string | null
          ref?: string
          review_token?: string
          source?: Database["public"]["Enums"]["order_source"]
          status?: Database["public"]["Enums"]["order_status"]
          status_changed_at?: string
          subtotal?: number
          theme_notes?: string | null
          total?: number
          tracking_number?: string | null
          updated_at?: string
          wilaya_code?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_commune_id_fkey"
            columns: ["commune_id"]
            isOneToOne: false
            referencedRelation: "communes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_delivery_company_id_fkey"
            columns: ["delivery_company_id"]
            isOneToOne: false
            referencedRelation: "delivery_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_wilaya_code_fkey"
            columns: ["wilaya_code"]
            isOneToOne: false
            referencedRelation: "wilayas"
            referencedColumns: ["code"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["payment_kind"]
          method: Database["public"]["Enums"]["payment_method"]
          note: string | null
          order_id: string | null
          received_at: string
          updated_at: string
          workshop_booking_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind: Database["public"]["Enums"]["payment_kind"]
          method: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          order_id?: string | null
          received_at?: string
          updated_at?: string
          workshop_booking_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["payment_kind"]
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          order_id?: string | null
          received_at?: string
          updated_at?: string
          workshop_booking_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_workshop_booking_id_fkey"
            columns: ["workshop_booking_id"]
            isOneToOne: false
            referencedRelation: "workshop_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt: string | null
          created_at: string
          id: string
          product_id: string
          sort_order: number
          storage_path: string
        }
        Insert: {
          alt?: string | null
          created_at?: string
          id?: string
          product_id: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          alt?: string | null
          created_at?: string
          id?: string
          product_id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_options: {
        Row: {
          created_at: string
          group_name: string
          id: string
          is_active: boolean
          name: string
          price_delta: number
          product_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          group_name: string
          id?: string
          is_active?: boolean
          name: string
          price_delta?: number
          product_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_name?: string
          id?: string
          is_active?: boolean
          name?: string
          price_delta?: number
          product_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_options_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          backorder: boolean
          base_price: number
          category_id: string
          code: number
          created_at: string
          description: string | null
          id: string
          internal_notes: string | null
          is_active: boolean
          is_bundle: boolean
          is_custom_quote: boolean
          is_wedding: boolean
          name: string
          prep_days: number
          sort_order: number
          stock_qty: number | null
          updated_at: string
        }
        Insert: {
          backorder?: boolean
          base_price?: number
          category_id: string
          code?: number
          created_at?: string
          description?: string | null
          id?: string
          internal_notes?: string | null
          is_active?: boolean
          is_bundle?: boolean
          is_custom_quote?: boolean
          is_wedding?: boolean
          name: string
          prep_days?: number
          sort_order?: number
          stock_qty?: number | null
          updated_at?: string
        }
        Update: {
          backorder?: boolean
          base_price?: number
          category_id?: string
          code?: number
          created_at?: string
          description?: string | null
          id?: string
          internal_notes?: string | null
          is_active?: boolean
          is_bundle?: boolean
          is_custom_quote?: boolean
          is_wedding?: boolean
          name?: string
          prep_days?: number
          sort_order?: number
          stock_qty?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      promotion_products: {
        Row: {
          product_id: string
          promotion_id: string
        }
        Insert: {
          product_id: string
          promotion_id: string
        }
        Update: {
          product_id?: string
          promotion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotion_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_products_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          category_id: string | null
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          kind: "percent" | "fixed_price"
          name: string
          scope: "products" | "category"
          starts_at: string
          updated_at: string
          value: number
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          kind: "percent" | "fixed_price"
          name: string
          scope: "products" | "category"
          starts_at?: string
          updated_at?: string
          value: number
        }
        Update: {
          category_id?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          kind?: "percent" | "fixed_price"
          name?: string
          scope?: "products" | "category"
          starts_at?: string
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "promotions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          expires_at: string
          hits: number
          key: string
          window_start: string
        }
        Insert: {
          expires_at: string
          hits: number
          key: string
          window_start: string
        }
        Update: {
          expires_at?: string
          hits?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          body: string | null
          created_at: string
          display_name: string
          id: string
          order_id: string
          product_id: string
          rating: number
          status: "pending" | "published" | "hidden"
          updated_at: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          display_name: string
          id?: string
          order_id: string
          product_id: string
          rating: number
          status?: "pending" | "published" | "hidden"
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          display_name?: string
          id?: string
          order_id?: string
          product_id?: string
          rating?: number
          status?: "pending" | "published" | "hidden"
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          catalog_visible: boolean
          closed_message: string | null
          default_prep_days: number
          deposit_always_wedding: boolean
          deposit_min_subtotal: number
          deposit_percent: number
          id: boolean
          logo_path: string | null
          orders_open: boolean
          payment_info: string | null
          photo_requests_enabled: boolean
          shop_name: string
          updated_at: string
          wedding_ready_days_before: number
          whatsapp_number: string | null
        }
        Insert: {
          catalog_visible?: boolean
          closed_message?: string | null
          default_prep_days?: number
          deposit_always_wedding?: boolean
          deposit_min_subtotal?: number
          deposit_percent?: number
          id?: boolean
          logo_path?: string | null
          orders_open?: boolean
          payment_info?: string | null
          photo_requests_enabled?: boolean
          shop_name?: string
          updated_at?: string
          wedding_ready_days_before?: number
          whatsapp_number?: string | null
        }
        Update: {
          catalog_visible?: boolean
          closed_message?: string | null
          default_prep_days?: number
          deposit_always_wedding?: boolean
          deposit_min_subtotal?: number
          deposit_percent?: number
          id?: boolean
          logo_path?: string | null
          orders_open?: boolean
          payment_info?: string | null
          photo_requests_enabled?: boolean
          shop_name?: string
          updated_at?: string
          wedding_ready_days_before?: number
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      wilayas: {
        Row: {
          code: number
          created_at: string
          is_active: boolean
          name_ar: string
          name_latin: string | null
        }
        Insert: {
          code: number
          created_at?: string
          is_active?: boolean
          name_ar: string
          name_latin?: string | null
        }
        Update: {
          code?: number
          created_at?: string
          is_active?: boolean
          name_ar?: string
          name_latin?: string | null
        }
        Relationships: []
      }
      workshop_bookings: {
        Row: {
          amount_due: number
          attended: boolean
          created_at: string
          customer_id: string | null
          id: string
          idempotency_key: string | null
          is_cancelled: boolean
          name: string
          notes: string | null
          phone: string
          seats: number
          source: Database["public"]["Enums"]["order_source"]
          unit_price: number
          updated_at: string
          workshop_id: string
        }
        Insert: {
          amount_due?: number | null // null: seats x price, computed by the database
          attended?: boolean
          created_at?: string
          customer_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_cancelled?: boolean
          name: string
          notes?: string | null
          phone: string
          seats?: number
          source?: Database["public"]["Enums"]["order_source"]
          unit_price?: never // copied from the workshop by trigger
          updated_at?: string
          workshop_id: string
        }
        Update: {
          amount_due?: number | null // null: seats x price, computed by the database
          attended?: boolean
          created_at?: string
          customer_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_cancelled?: boolean
          name?: string
          notes?: string | null
          phone?: string
          seats?: number
          source?: Database["public"]["Enums"]["order_source"]
          unit_price?: never // copied from the workshop by trigger
          updated_at?: string
          workshop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workshop_bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_bookings_workshop_id_fkey"
            columns: ["workshop_id"]
            isOneToOne: false
            referencedRelation: "workshops"
            referencedColumns: ["id"]
          },
        ]
      }
      workshops: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          is_public: boolean
          notes: string | null
          place: string | null
          price_per_seat: number
          seats: number
          starts_at: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          is_public?: boolean
          notes?: string | null
          place?: string | null
          price_per_seat?: number
          seats: number
          starts_at: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          is_public?: boolean
          notes?: string | null
          place?: string | null
          price_per_seat?: number
          seats?: number
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      workshop_booking_balances: {
        Row: {
          amount_due: number | null
          attended: boolean | null
          balance: number | null
          booking_id: string | null
          is_cancelled: boolean | null
          overpaid: number | null
          paid_net: number | null
          seats: number | null
          workshop_id: string | null
        }
        Relationships: []
      }
      workshop_stats: {
        Row: {
          booked_seats: number | null
          bookings_count: number | null
          collected: number | null
          outstanding: number | null
          remaining_seats: number | null
          workshop_id: string | null
        }
        Relationships: []
      }
      order_balances: {
        Row: {
          balance: number | null
          customer_id: string | null
          is_open: boolean | null
          order_id: string | null
          overpaid: number | null
          paid_in: number | null
          paid_net: number | null
          ref: string | null
          refunded: number | null
          status: Database["public"]["Enums"]["order_status"] | null
          total: number | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      create_workshop_booking: { Args: { payload: Json }; Returns: Json }
      get_public_workshop: { Args: { p_id: string }; Returns: Json }
      admin_close_order: {
        Args: {
          p_confirm_delivered?: boolean
          p_expected_status: Database["public"]["Enums"]["order_status"]
          p_order_id: string
          p_refund?: Json
          p_status: Database["public"]["Enums"]["order_status"]
        }
        Returns: Json
      }
      admin_create_order: { Args: { payload: Json }; Returns: Json }
      admin_delete_order_item: {
        Args: {
          p_confirm_delivered?: boolean
          p_item_id: string
          p_order_id: string
        }
        Returns: Json
      }
      admin_list_orders: {
        Args: {
          p_category_id?: string
          p_date_field?: string
          p_from?: string
          p_limit?: number
          p_offset?: number
          p_overdue?: boolean
          p_search?: string
          p_status?: Database["public"]["Enums"]["order_status"]
          p_to?: string
          p_wedding?: boolean
        }
        Returns: Json
      }
      admin_save_order_item: {
        Args: {
          p_confirm_delivered?: boolean
          p_item: Json
          p_order_id: string
        }
        Returns: Json
      }
      check_coupon: {
        Args: { p_code: string; p_items: Json; p_phone?: string }
        Returns: Json
      }
      check_rate_limit: {
        Args: { p_key: string; p_max: number; p_window: string }
        Returns: boolean
      }
      create_order: { Args: { payload: Json }; Returns: Json }
      finance_breakdown: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      finance_summary: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      finance_trend: {
        Args: { p_months?: number; p_until?: string }
        Returns: Json
      }
      get_communes: { Args: { p_wilaya_code: number }; Returns: Json }
      get_delivery_quote: {
        Args: {
          p_company_id?: string
          p_delivery_type: Database["public"]["Enums"]["delivery_type"]
          p_wilaya_code: number
        }
        Returns: Json
      }
      get_product_reviews: { Args: { p_code: number }; Returns: Json }
      get_public_catalog: { Args: never; Returns: Json }
      get_public_workshops: { Args: never; Returns: Json }
      get_review_form: { Args: { p_token: string }; Returns: Json }
      is_admin: { Args: never; Returns: boolean }
      normalize_phone_dz: { Args: { p: string }; Returns: string }
      shop_period_bounds: {
        Args: { p_from: string; p_to: string }
        Returns: {
          end_at: string
          start_at: string
        }[]
      }
      shop_today: { Args: never; Returns: string }
      storage_orphans: {
        Args: { p_limit?: number; p_min_age?: string }
        Returns: {
          bucket_id: string
          created_at: string
          name: string
        }[]
      }
      submit_review: { Args: { payload: Json }; Returns: Json }
    }
    Enums: {
      delivery_type: "home" | "office"
      order_source: "form" | "admin"
      order_status:
        | "new"
        | "awaiting_deposit"
        | "confirmed"
        | "in_production"
        | "ready"
        | "shipped"
        | "delivered"
        | "cancelled"
        | "returned"
      payment_kind: "deposit" | "balance" | "full" | "refund"
      payment_method: "cash" | "ccp" | "baridimob" | "other"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      delivery_type: ["home", "office"],
      order_source: ["form", "admin"],
      order_status: [
        "new",
        "awaiting_deposit",
        "confirmed",
        "in_production",
        "ready",
        "shipped",
        "delivered",
        "cancelled",
        "returned",
      ],
      payment_kind: ["deposit", "balance", "full", "refund"],
      payment_method: ["cash", "ccp", "baridimob", "other"],
    },
  },
} as const
