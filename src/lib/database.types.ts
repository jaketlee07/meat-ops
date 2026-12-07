export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      alert_digests: {
        Row: {
          claimed_at: string
          digest_date: string
          failure_kind: string | null
          finished_at: string | null
          model: string | null
          paragraphs: string[] | null
          status: string
        }
        Insert: {
          claimed_at: string
          digest_date: string
          failure_kind?: string | null
          finished_at?: string | null
          model?: string | null
          paragraphs?: string[] | null
          status: string
        }
        Update: {
          claimed_at?: string
          digest_date?: string
          failure_kind?: string | null
          finished_at?: string | null
          model?: string | null
          paragraphs?: string[] | null
          status?: string
        }
        Relationships: []
      }
      alerts: {
        Row: {
          batch_id: string | null
          closed_at: string | null
          created_at: string
          ended_at: string | null
          facts: Json
          id: string
          lot_id: string | null
          product_id: string
          severity: string
          status: string
          type: string
          updated_at: string
        }
        Insert: {
          batch_id?: string | null
          closed_at?: string | null
          created_at?: string
          ended_at?: string | null
          facts: Json
          id?: string
          lot_id?: string | null
          product_id: string
          severity: string
          status?: string
          type: string
          updated_at?: string
        }
        Update: {
          batch_id?: string | null
          closed_at?: string | null
          created_at?: string
          ended_at?: string | null
          facts?: Json
          id?: string
          lot_id?: string | null
          product_id?: string
          severity?: string
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "production_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_current_menu"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_pricing"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_sale_summary"
            referencedColumns: ["finished_product_id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_on_hand"
            referencedColumns: ["product_id"]
          },
        ]
      }
      business_details: {
        Row: {
          address: string
          business_name: string
          id: boolean
          phone: string
        }
        Insert: {
          address: string
          business_name: string
          id?: boolean
          phone: string
        }
        Update: {
          address?: string
          business_name?: string
          id?: boolean
          phone?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          created_at: string
          id: string
          name: string
          notes: string | null
          payment_terms_days: number
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          payment_terms_days?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          payment_terms_days?: number
        }
        Relationships: []
      }
      fee_types: {
        Row: {
          code: string
          id: string
          kind: string
          name: string
          sort_order: number
        }
        Insert: {
          code: string
          id?: string
          kind: string
          name: string
          sort_order?: number
        }
        Update: {
          code?: string
          id?: string
          kind?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      finished_goods: {
        Row: {
          batch_id: string
          cost_per_lb: number
          finished_product_id: string
          id: string
          lbs_produced: number
          lbs_remaining: number
          produced_date: string
          produced_seq: number
        }
        Insert: {
          batch_id: string
          cost_per_lb: number
          finished_product_id: string
          id?: string
          lbs_produced: number
          lbs_remaining: number
          produced_date?: string
          produced_seq?: never
        }
        Update: {
          batch_id?: string
          cost_per_lb?: number
          finished_product_id?: string
          id?: string
          lbs_produced?: number
          lbs_remaining?: number
          produced_date?: string
          produced_seq?: never
        }
        Relationships: [
          {
            foreignKeyName: "finished_goods_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "production_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finished_goods_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finished_goods_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "v_current_menu"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "finished_goods_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "v_product_pricing"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "finished_goods_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "v_sale_summary"
            referencedColumns: ["finished_product_id"]
          },
          {
            foreignKeyName: "finished_goods_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_on_hand"
            referencedColumns: ["product_id"]
          },
        ]
      }
      import_draft_lines: {
        Row: {
          id: string
          import_draft_id: string
          line_no: number
          lot_id: string | null
          product_id: string | null
          received_date: string | null
          status: string
          unit_cost: number | null
          unsure_fields: string[]
          vendor_id: string | null
          weight_lbs: number | null
          words: string | null
        }
        Insert: {
          id?: string
          import_draft_id: string
          line_no: number
          lot_id?: string | null
          product_id?: string | null
          received_date?: string | null
          status?: string
          unit_cost?: number | null
          unsure_fields?: string[]
          vendor_id?: string | null
          weight_lbs?: number | null
          words?: string | null
        }
        Update: {
          id?: string
          import_draft_id?: string
          line_no?: number
          lot_id?: string | null
          product_id?: string | null
          received_date?: string | null
          status?: string
          unit_cost?: number | null
          unsure_fields?: string[]
          vendor_id?: string | null
          weight_lbs?: number | null
          words?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_draft_lines_import_draft_id_fkey"
            columns: ["import_draft_id"]
            isOneToOne: false
            referencedRelation: "import_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_draft_lines_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: true
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_draft_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_draft_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_current_menu"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "import_draft_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_pricing"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "import_draft_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_sale_summary"
            referencedColumns: ["finished_product_id"]
          },
          {
            foreignKeyName: "import_draft_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_on_hand"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "import_draft_lines_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      import_drafts: {
        Row: {
          capture_image: string | null
          capture_image_type: string | null
          capture_text: string | null
          captured_at: string
          captured_on: string
          id: string
          model: string
          settled_at: string | null
          source: string
          status: string
        }
        Insert: {
          capture_image?: string | null
          capture_image_type?: string | null
          capture_text?: string | null
          captured_at?: string
          captured_on: string
          id?: string
          model: string
          settled_at?: string | null
          source: string
          status?: string
        }
        Update: {
          capture_image?: string | null
          capture_image_type?: string | null
          capture_text?: string | null
          captured_at?: string
          captured_on?: string
          id?: string
          model?: string
          settled_at?: string | null
          source?: string
          status?: string
        }
        Relationships: []
      }
      inventory_balances: {
        Row: {
          moving_avg_cost: number
          product_id: string
          qty_on_hand: number
          updated_at: string
        }
        Insert: {
          moving_avg_cost?: number
          product_id: string
          qty_on_hand?: number
          updated_at?: string
        }
        Update: {
          moving_avg_cost?: number
          product_id?: string
          qty_on_hand?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_balances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_balances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "v_current_menu"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_balances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "v_product_pricing"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "inventory_balances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "v_sale_summary"
            referencedColumns: ["finished_product_id"]
          },
          {
            foreignKeyName: "inventory_balances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "v_stock_on_hand"
            referencedColumns: ["product_id"]
          },
        ]
      }
      labor_rate: {
        Row: {
          id: boolean
          rate_per_hour: number
          updated_at: string
        }
        Insert: {
          id?: boolean
          rate_per_hour: number
          updated_at?: string
        }
        Update: {
          id?: boolean
          rate_per_hour?: number
          updated_at?: string
        }
        Relationships: []
      }
      locations: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      lot_adjustments: {
        Row: {
          adjusted_at: string
          id: string
          lot_id: string
          new_remaining_lbs: number
          note: string | null
          old_remaining_lbs: number
          reason: string
          stock_seq: number
        }
        Insert: {
          adjusted_at?: string
          id?: string
          lot_id: string
          new_remaining_lbs: number
          note?: string | null
          old_remaining_lbs: number
          reason: string
          stock_seq?: number
        }
        Update: {
          adjusted_at?: string
          id?: string
          lot_id?: string
          new_remaining_lbs?: number
          note?: string | null
          old_remaining_lbs?: number
          reason?: string
          stock_seq?: number
        }
        Relationships: [
          {
            foreignKeyName: "lot_adjustments_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
        ]
      }
      lot_moves: {
        Row: {
          finished_goods_id: string | null
          from_location_id: string | null
          id: string
          lot_id: string | null
          move_seq: number
          moved_at: string
          moved_by: string | null
          to_location_id: string
        }
        Insert: {
          finished_goods_id?: string | null
          from_location_id?: string | null
          id?: string
          lot_id?: string | null
          move_seq?: never
          moved_at?: string
          moved_by?: string | null
          to_location_id: string
        }
        Update: {
          finished_goods_id?: string | null
          from_location_id?: string | null
          id?: string
          lot_id?: string | null
          move_seq?: never
          moved_at?: string
          moved_by?: string | null
          to_location_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lot_moves_finished_goods_id_fkey"
            columns: ["finished_goods_id"]
            isOneToOne: false
            referencedRelation: "finished_goods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_moves_from_location_id_fkey"
            columns: ["from_location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_moves_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lot_moves_to_location_id_fkey"
            columns: ["to_location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
        ]
      }
      lots: {
        Row: {
          corrected_unit_cost: number | null
          corrected_weight_lbs: number | null
          created_at: string
          current_unit_cost: number | null
          current_weight_lbs: number | null
          id: string
          lot_number: string
          notes: string | null
          prior_avg_cost: number | null
          product_id: string
          receipt_seq: number
          received_date: string
          remaining_lbs: number
          unit_cost: number
          vendor_id: string
          void_reason: string | null
          voided_at: string | null
          weight_lbs: number
        }
        Insert: {
          corrected_unit_cost?: number | null
          corrected_weight_lbs?: number | null
          created_at?: string
          current_unit_cost?: number | null
          current_weight_lbs?: number | null
          id?: string
          lot_number: string
          notes?: string | null
          prior_avg_cost?: number | null
          product_id: string
          receipt_seq?: never
          received_date?: string
          remaining_lbs: number
          unit_cost: number
          vendor_id: string
          void_reason?: string | null
          voided_at?: string | null
          weight_lbs: number
        }
        Update: {
          corrected_unit_cost?: number | null
          corrected_weight_lbs?: number | null
          created_at?: string
          current_unit_cost?: number | null
          current_weight_lbs?: number | null
          id?: string
          lot_number?: string
          notes?: string | null
          prior_avg_cost?: number | null
          product_id?: string
          receipt_seq?: never
          received_date?: string
          remaining_lbs?: number
          unit_cost?: number
          vendor_id?: string
          void_reason?: string | null
          voided_at?: string | null
          weight_lbs?: number
        }
        Relationships: [
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_current_menu"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_pricing"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_sale_summary"
            referencedColumns: ["finished_product_id"]
          },
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_on_hand"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "lots_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      product_fees: {
        Row: {
          amount_per_lb: number
          fee_type_id: string
          product_id: string
        }
        Insert: {
          amount_per_lb?: number
          fee_type_id: string
          product_id: string
        }
        Update: {
          amount_per_lb?: number
          fee_type_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_fees_fee_type_id_fkey"
            columns: ["fee_type_id"]
            isOneToOne: false
            referencedRelation: "fee_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_fees_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_fees_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_current_menu"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_fees_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_pricing"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_fees_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_sale_summary"
            referencedColumns: ["finished_product_id"]
          },
          {
            foreignKeyName: "product_fees_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_on_hand"
            referencedColumns: ["product_id"]
          },
        ]
      }
      production_batch_lots: {
        Row: {
          batch_id: string
          id: string
          lbs_consumed: number
          lot_id: string
          lot_unit_cost: number
        }
        Insert: {
          batch_id: string
          id?: string
          lbs_consumed: number
          lot_id: string
          lot_unit_cost: number
        }
        Update: {
          batch_id?: string
          id?: string
          lbs_consumed?: number
          lot_id?: string
          lot_unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "production_batch_lots_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "production_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_batch_lots_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
        ]
      }
      production_batches: {
        Row: {
          batch_number: string
          cost_per_finished_lb: number
          created_at: string
          crew_hours: number | null
          crew_size: number | null
          finished_lbs_out: number
          finished_product_id: string
          id: string
          labor_per_finished_lb: number | null
          labor_rate_per_hour: number | null
          notes: string | null
          production_date: string
          raw_cost_total: number
          raw_lbs_in: number
          reversal_reason: string | null
          reversed_at: string | null
          shrink_pct_used: number
          stock_seq: number
        }
        Insert: {
          batch_number: string
          cost_per_finished_lb: number
          created_at?: string
          crew_hours?: number | null
          crew_size?: number | null
          finished_lbs_out: number
          finished_product_id: string
          id?: string
          labor_per_finished_lb?: number | null
          labor_rate_per_hour?: number | null
          notes?: string | null
          production_date?: string
          raw_cost_total: number
          raw_lbs_in: number
          reversal_reason?: string | null
          reversed_at?: string | null
          shrink_pct_used: number
          stock_seq?: number
        }
        Update: {
          batch_number?: string
          cost_per_finished_lb?: number
          created_at?: string
          crew_hours?: number | null
          crew_size?: number | null
          finished_lbs_out?: number
          finished_product_id?: string
          id?: string
          labor_per_finished_lb?: number | null
          labor_rate_per_hour?: number | null
          notes?: string | null
          production_date?: string
          raw_cost_total?: number
          raw_lbs_in?: number
          reversal_reason?: string | null
          reversed_at?: string | null
          shrink_pct_used?: number
          stock_seq?: number
        }
        Relationships: [
          {
            foreignKeyName: "production_batches_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_batches_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "v_current_menu"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "production_batches_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "v_product_pricing"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "production_batches_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "v_sale_summary"
            referencedColumns: ["finished_product_id"]
          },
          {
            foreignKeyName: "production_batches_finished_product_id_fkey"
            columns: ["finished_product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_on_hand"
            referencedColumns: ["product_id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          brand: string | null
          code: string
          created_at: string
          description: string
          id: string
          kind: string
          lbs_per_pack: number | null
          list_price_per_lb: number | null
          pack_style: string | null
          raw_product_id: string | null
          shrink_pct: number | null
          species: string | null
          target_margin_pct: number | null
        }
        Insert: {
          active?: boolean
          brand?: string | null
          code: string
          created_at?: string
          description: string
          id?: string
          kind: string
          lbs_per_pack?: number | null
          list_price_per_lb?: number | null
          pack_style?: string | null
          raw_product_id?: string | null
          shrink_pct?: number | null
          species?: string | null
          target_margin_pct?: number | null
        }
        Update: {
          active?: boolean
          brand?: string | null
          code?: string
          created_at?: string
          description?: string
          id?: string
          kind?: string
          lbs_per_pack?: number | null
          list_price_per_lb?: number | null
          pack_style?: string | null
          raw_product_id?: string | null
          shrink_pct?: number | null
          species?: string | null
          target_margin_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_raw_product_id_fkey"
            columns: ["raw_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_raw_product_id_fkey"
            columns: ["raw_product_id"]
            isOneToOne: false
            referencedRelation: "v_current_menu"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "products_raw_product_id_fkey"
            columns: ["raw_product_id"]
            isOneToOne: false
            referencedRelation: "v_product_pricing"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "products_raw_product_id_fkey"
            columns: ["raw_product_id"]
            isOneToOne: false
            referencedRelation: "v_sale_summary"
            referencedColumns: ["finished_product_id"]
          },
          {
            foreignKeyName: "products_raw_product_id_fkey"
            columns: ["raw_product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_on_hand"
            referencedColumns: ["product_id"]
          },
        ]
      }
      receipt_corrections: {
        Row: {
          corrected_at: string
          correction_seq: number
          id: string
          lot_id: string
          new_unit_cost: number
          new_weight_lbs: number
          old_unit_cost: number
          old_weight_lbs: number
          reason: string
        }
        Insert: {
          corrected_at?: string
          correction_seq?: never
          id?: string
          lot_id: string
          new_unit_cost: number
          new_weight_lbs: number
          old_unit_cost: number
          old_weight_lbs: number
          reason: string
        }
        Update: {
          corrected_at?: string
          correction_seq?: never
          id?: string
          lot_id?: string
          new_unit_cost?: number
          new_weight_lbs?: number
          old_unit_cost?: number
          old_weight_lbs?: number
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipt_corrections_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          cost_per_lb: number
          finished_goods_id: string
          id: string
          lbs_sold: number
          price_per_lb: number
          sale_id: string
        }
        Insert: {
          cost_per_lb: number
          finished_goods_id: string
          id?: string
          lbs_sold: number
          price_per_lb: number
          sale_id: string
        }
        Update: {
          cost_per_lb?: number
          finished_goods_id?: string
          id?: string
          lbs_sold?: number
          price_per_lb?: number
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_finished_goods_id_fkey"
            columns: ["finished_goods_id"]
            isOneToOne: false
            referencedRelation: "finished_goods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_sale_invoice"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_sale_summary"
            referencedColumns: ["sale_id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "v_sale_traceability"
            referencedColumns: ["sale_id"]
          },
        ]
      }
      sales: {
        Row: {
          created_at: string
          customer_id: string | null
          id: string
          sale_date: string
          sale_number: string
          void_reason: string | null
          voided_at: string | null
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          id?: string
          sale_date?: string
          sale_number: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          id?: string
          sale_date?: string
          sale_number?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      vendors: {
        Row: {
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
        }
        Insert: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
        }
        Update: {
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      v_alerts: {
        Row: {
          batch_id: string | null
          batch_number: string | null
          closed_at: string | null
          code: string | null
          created_at: string | null
          description: string | null
          ended_at: string | null
          facts: Json | null
          id: string | null
          lot_id: string | null
          lot_number: string | null
          produced_seq: number | null
          product_id: string | null
          production_date: string | null
          receipt_seq: number | null
          received_date: string | null
          severity: string | null
          status: string | null
          type: string | null
          updated_at: string | null
          vendor_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alerts_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "production_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_current_menu"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_product_pricing"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_sale_summary"
            referencedColumns: ["finished_product_id"]
          },
          {
            foreignKeyName: "alerts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "v_stock_on_hand"
            referencedColumns: ["product_id"]
          },
        ]
      }
      v_current_menu: {
        Row: {
          code: string | null
          description: string | null
          final_price_per_lb: number | null
          finished_lbs_available: number | null
          list_price_per_lb: number | null
          product_id: string | null
          raw_lbs_available: number | null
          sellable: boolean | null
          species: string | null
        }
        Relationships: []
      }
      v_daily_sales: {
        Row: {
          sale_date: string | null
          sales_total: number | null
        }
        Relationships: []
      }
      v_location_stock: {
        Row: {
          lbs: number | null
          location: string | null
          location_id: string | null
          product_id: string | null
        }
        Relationships: []
      }
      v_lot_locations: {
        Row: {
          kind: string | null
          location: string | null
          location_id: string | null
          stock_id: string | null
        }
        Relationships: []
      }
      v_product_pricing: {
        Row: {
          below_target: boolean | null
          code: string | null
          cost_per_lb: number | null
          description: string | null
          final_price_per_lb: number | null
          has_cost: boolean | null
          list_price_per_lb: number | null
          margin_at_list_pct: number | null
          margin_per_lb: number | null
          needs_new_price: boolean | null
          post_shrink_cost_per_lb: number | null
          price_action: string | null
          processing_fees_per_lb: number | null
          product_id: string | null
          raw_cost_per_lb: number | null
          shrink_pct: number | null
          species: string | null
          suggested_list_price: number | null
          target_margin_pct: number | null
        }
        Relationships: []
      }
      v_sale_invoice: {
        Row: {
          customer: string | null
          due_date: string | null
          lbs_sold: number | null
          payment_terms_days: number | null
          price_per_lb: number | null
          product: string | null
          product_code: string | null
          sale_date: string | null
          sale_id: string | null
          sale_number: string | null
          total: number | null
          voided_at: string | null
        }
        Relationships: []
      }
      v_sale_summary: {
        Row: {
          created_at: string | null
          customer: string | null
          customer_id: string | null
          finished_code: string | null
          finished_product: string | null
          finished_product_id: string | null
          lbs_sold: number | null
          price_per_lb: number | null
          sale_date: string | null
          sale_id: string | null
          sale_number: string | null
          void_reason: string | null
          voided_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      v_sale_traceability: {
        Row: {
          batch_number: string | null
          customer: string | null
          customer_id: string | null
          finished_code: string | null
          finished_product: string | null
          lbs_sold: number | null
          price_per_lb: number | null
          produced_seq: number | null
          production_date: string | null
          raw_code: string | null
          raw_lbs_from_lot: number | null
          raw_lot: string | null
          raw_lot_cost_per_lb: number | null
          raw_product: string | null
          receipt_seq: number | null
          received_date: string | null
          sale_created_at: string | null
          sale_date: string | null
          sale_id: string | null
          sale_item_id: string | null
          sale_number: string | null
          vendor: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      v_stock_lots: {
        Row: {
          code: string | null
          cost_per_lb: number | null
          description: string | null
          draw_rank: number | null
          kind: string | null
          lbs_left: number | null
          location: string | null
          location_id: string | null
          number: string | null
          product_id: string | null
          stock_date: string | null
          stock_id: string | null
          value: number | null
          vendor: string | null
        }
        Relationships: []
      }
      v_stock_on_hand: {
        Row: {
          active: boolean | null
          code: string | null
          description: string | null
          kind: string | null
          lbs_on_hand: number | null
          product_id: string | null
        }
        Insert: {
          active?: boolean | null
          code?: string | null
          description?: string | null
          kind?: string | null
          lbs_on_hand?: never
          product_id?: string | null
        }
        Update: {
          active?: boolean | null
          code?: string | null
          description?: string | null
          kind?: string | null
          lbs_on_hand?: never
          product_id?: string | null
        }
        Relationships: []
      }
      v_stock_value: {
        Row: {
          finished_value: number | null
          raw_value: number | null
          total_value: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      adjust_lot: {
        Args: {
          p_lot_id: string
          p_new_remaining_lbs: number
          p_note?: string
          p_reason: string
        }
        Returns: {
          corrected_unit_cost: number | null
          corrected_weight_lbs: number | null
          created_at: string
          current_unit_cost: number | null
          current_weight_lbs: number | null
          id: string
          lot_number: string
          notes: string | null
          prior_avg_cost: number | null
          product_id: string
          receipt_seq: number
          received_date: string
          remaining_lbs: number
          unit_cost: number
          vendor_id: string
          void_reason: string | null
          voided_at: string | null
          weight_lbs: number
        }
        SetofOptions: {
          from: "*"
          to: "lots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_alert_price: {
        Args: { p_alert_id: string; p_price_per_lb: number }
        Returns: {
          active: boolean
          brand: string | null
          code: string
          created_at: string
          description: string
          id: string
          kind: string
          lbs_per_pack: number | null
          list_price_per_lb: number | null
          pack_style: string | null
          raw_product_id: string | null
          shrink_pct: number | null
          species: string | null
          target_margin_pct: number | null
        }
        SetofOptions: {
          from: "*"
          to: "products"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      check_operator: { Args: never; Returns: undefined }
      confirm_import_draft: {
        Args: { p_draft_id: string; p_lines: Json; p_location_id?: string }
        Returns: {
          corrected_unit_cost: number | null
          corrected_weight_lbs: number | null
          created_at: string
          current_unit_cost: number | null
          current_weight_lbs: number | null
          id: string
          lot_number: string
          notes: string | null
          prior_avg_cost: number | null
          product_id: string
          receipt_seq: number
          received_date: string
          remaining_lbs: number
          unit_cost: number
          vendor_id: string
          void_reason: string | null
          voided_at: string | null
          weight_lbs: number
        }[]
        SetofOptions: {
          from: "*"
          to: "lots"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      correct_receipt: {
        Args: {
          p_lot_id: string
          p_reason: string
          p_unit_cost: number
          p_weight_lbs: number
        }
        Returns: {
          corrected_unit_cost: number | null
          corrected_weight_lbs: number | null
          created_at: string
          current_unit_cost: number | null
          current_weight_lbs: number | null
          id: string
          lot_number: string
          notes: string | null
          prior_avg_cost: number | null
          product_id: string
          receipt_seq: number
          received_date: string
          remaining_lbs: number
          unit_cost: number
          vendor_id: string
          void_reason: string | null
          voided_at: string | null
          weight_lbs: number
        }
        SetofOptions: {
          from: "*"
          to: "lots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_import_draft: {
        Args: {
          p_capture_image?: string
          p_capture_image_type?: string
          p_capture_text?: string
          p_captured_on: string
          p_lines: Json
          p_model: string
          p_source: string
        }
        Returns: {
          capture_image: string | null
          capture_image_type: string | null
          capture_text: string | null
          captured_at: string
          captured_on: string
          id: string
          model: string
          settled_at: string | null
          source: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "import_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      discard_import_draft: {
        Args: { p_draft_id: string }
        Returns: {
          capture_image: string | null
          capture_image_type: string | null
          capture_text: string | null
          captured_at: string
          captured_on: string
          id: string
          model: string
          settled_at: string | null
          source: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "import_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dismiss_alert: {
        Args: { p_alert_id: string }
        Returns: {
          batch_id: string | null
          closed_at: string | null
          created_at: string
          ended_at: string | null
          facts: Json
          id: string
          lot_id: string | null
          product_id: string
          severity: string
          status: string
          type: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "alerts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finish_digest: {
        Args: { p_date: string; p_failure_kind: string; p_paragraphs: string[] }
        Returns: {
          claimed_at: string
          digest_date: string
          failure_kind: string | null
          finished_at: string | null
          model: string | null
          paragraphs: string[] | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "alert_digests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      move_lot: {
        Args: { p_kind: string; p_location_id: string; p_stock_id: string }
        Returns: {
          finished_goods_id: string | null
          from_location_id: string | null
          id: string
          lot_id: string | null
          move_seq: number
          moved_at: string
          moved_by: string | null
          to_location_id: string
        }
        SetofOptions: {
          from: "*"
          to: "lot_moves"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      price_what_if: {
        Args: { p_raw_cost_per_lb: number; p_raw_product_id: string }
        Returns: {
          code: string
          cost_per_lb: number
          description: string
          final_price_per_lb: number
          list_price_per_lb: number
          margin_at_list_pct: number
          product_id: string
          suggested_list_price: number
          target_margin_pct: number
        }[]
      }
      produce_batch: {
        Args: {
          p_batch_number?: string
          p_crew_hours?: number
          p_crew_size?: number
          p_finished_lbs_out?: number
          p_finished_product_id: string
          p_location_id?: string
          p_notes?: string
          p_production_date?: string
          p_raw_lbs_in: number
        }
        Returns: {
          batch_number: string
          cost_per_finished_lb: number
          created_at: string
          crew_hours: number | null
          crew_size: number | null
          finished_lbs_out: number
          finished_product_id: string
          id: string
          labor_per_finished_lb: number | null
          labor_rate_per_hour: number | null
          notes: string | null
          production_date: string
          raw_cost_total: number
          raw_lbs_in: number
          reversal_reason: string | null
          reversed_at: string | null
          shrink_pct_used: number
          stock_seq: number
        }
        SetofOptions: {
          from: "*"
          to: "production_batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      raw_cost_report: {
        Args: { p_from: string; p_to: string }
        Returns: {
          average_paid: number
          code: string
          description: string
          highest_paid: number
          highest_received: string
          highest_vendor: string
          lbs_received: number
          lowest_paid: number
          lowest_received: string
          lowest_vendor: string
          product_id: string
          receipts: number
        }[]
      }
      receive_lot: {
        Args: {
          p_location_id?: string
          p_lot_number?: string
          p_notes?: string
          p_product_id: string
          p_received?: string
          p_unit_cost: number
          p_vendor_id: string
          p_weight_lbs: number
        }
        Returns: {
          corrected_unit_cost: number | null
          corrected_weight_lbs: number | null
          created_at: string
          current_unit_cost: number | null
          current_weight_lbs: number | null
          id: string
          lot_number: string
          notes: string | null
          prior_avg_cost: number | null
          product_id: string
          receipt_seq: number
          received_date: string
          remaining_lbs: number
          unit_cost: number
          vendor_id: string
          void_reason: string | null
          voided_at: string | null
          weight_lbs: number
        }
        SetofOptions: {
          from: "*"
          to: "lots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_sale: {
        Args: {
          p_customer_id?: string
          p_finished_product_id: string
          p_lbs: number
          p_price_per_lb: number
          p_sale_date?: string
          p_sale_number?: string
        }
        Returns: {
          created_at: string
          customer_id: string | null
          id: string
          sale_date: string
          sale_number: string
          void_reason: string | null
          voided_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "sales"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      refresh_alerts: {
        Args: { p_today: string }
        Returns: {
          open_count: number
          urgent_count: number
        }[]
      }
      reverse_batch: {
        Args: { p_batch_id: string; p_reason: string }
        Returns: {
          batch_number: string
          cost_per_finished_lb: number
          created_at: string
          crew_hours: number | null
          crew_size: number | null
          finished_lbs_out: number
          finished_product_id: string
          id: string
          labor_per_finished_lb: number | null
          labor_rate_per_hour: number | null
          notes: string | null
          production_date: string
          raw_cost_total: number
          raw_lbs_in: number
          reversal_reason: string | null
          reversed_at: string | null
          shrink_pct_used: number
          stock_seq: number
        }
        SetofOptions: {
          from: "*"
          to: "production_batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_labor_rate: {
        Args: { p_rate: number }
        Returns: {
          id: boolean
          rate_per_hour: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "labor_rate"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_list_price: {
        Args: { p_price_per_lb: number; p_product_id: string }
        Returns: {
          active: boolean
          brand: string | null
          code: string
          created_at: string
          description: string
          id: string
          kind: string
          lbs_per_pack: number | null
          list_price_per_lb: number | null
          pack_style: string | null
          raw_product_id: string | null
          shrink_pct: number | null
          species: string | null
          target_margin_pct: number | null
        }
        SetofOptions: {
          from: "*"
          to: "products"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_target_margin: {
        Args: { p_product_id: string; p_target_percent: number }
        Returns: {
          active: boolean
          brand: string | null
          code: string
          created_at: string
          description: string
          id: string
          kind: string
          lbs_per_pack: number | null
          list_price_per_lb: number | null
          pack_style: string | null
          raw_product_id: string | null
          shrink_pct: number | null
          species: string | null
          target_margin_pct: number | null
        }
        SetofOptions: {
          from: "*"
          to: "products"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_digest: {
        Args: { p_automatic: boolean; p_date: string }
        Returns: {
          failure_kind: string
          paragraphs: string[]
          result: string
        }[]
      }
      void_receipt: {
        Args: { p_lot_id: string; p_reason: string }
        Returns: {
          corrected_unit_cost: number | null
          corrected_weight_lbs: number | null
          created_at: string
          current_unit_cost: number | null
          current_weight_lbs: number | null
          id: string
          lot_number: string
          notes: string | null
          prior_avg_cost: number | null
          product_id: string
          receipt_seq: number
          received_date: string
          remaining_lbs: number
          unit_cost: number
          vendor_id: string
          void_reason: string | null
          voided_at: string | null
          weight_lbs: number
        }
        SetofOptions: {
          from: "*"
          to: "lots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      void_sale: {
        Args: { p_reason: string; p_sale_id: string }
        Returns: {
          created_at: string
          customer_id: string | null
          id: string
          sale_date: string
          sale_number: string
          void_reason: string | null
          voided_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "sales"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

