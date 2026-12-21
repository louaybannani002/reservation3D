export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "public": {
          Tables: {
            "booking_requests": {
                  Row: {
                    "created_at": string,"hold_ids": (string)[],"idempotency_key": string,"notes": string,"party_size": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hold_ids": (string)[],"idempotency_key": string,"notes"?: string,"party_size": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"hold_ids"?: (string)[],"idempotency_key"?: string,"notes"?: string,"party_size"?: number,"user_id"?: string
                  }
                  Relationships: [

                  ]
                },"holds": {
                  Row: {
                    "created_at": string,"expires_at": string,"id": string,"period": unknown,"seat_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at": string,"id"?: string,"period": unknown,"seat_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"id"?: string,"period"?: unknown,"seat_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "holds_seat_id_fkey"
      columns: ["seat_id"]
isOneToOne: false
      referencedRelation: "seats"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "id": string,"name": string,"phone": string | null,"role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"name": string,"phone"?: string | null,"role"?: string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"phone"?: string | null,"role"?: string
                  }
                  Relationships: [

                  ]
                },"rate_limits": {
                  Row: {
                    "calls": number,"user_id": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calls": number,"user_id": string,"window_start": string
                  }
                  Update: {
                    "calls"?: number,"user_id"?: string,"window_start"?: string
                  }
                  Relationships: [

                  ]
                },"reservations": {
                  Row: {
                    "booking_request_id": string | null,"created_at": string,"id": string,"idempotency_key": string,"party_size": number,"period": unknown,"seat_id": string,"status": string,"table_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_request_id"?: string | null,"created_at"?: string,"id"?: string,"idempotency_key": string,"party_size"?: number,"period": unknown,"seat_id": string,"status"?: string,"table_id": string,"user_id": string
                  }
                  Update: {
                    "booking_request_id"?: string | null,"created_at"?: string,"id"?: string,"idempotency_key"?: string,"party_size"?: number,"period"?: unknown,"seat_id"?: string,"status"?: string,"table_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reservations_booking_request_id_fkey"
      columns: ["booking_request_id"]
isOneToOne: false
      referencedRelation: "booking_requests"
      referencedColumns: ["idempotency_key"]
    },{
      foreignKeyName: "reservations_seat_id_table_id_fkey"
      columns: ["seat_id","table_id"]
isOneToOne: false
      referencedRelation: "seats"
      referencedColumns: ["id","table_id"]
    },{
      foreignKeyName: "reservations_table_id_fkey"
      columns: ["table_id"]
isOneToOne: false
      referencedRelation: "restaurant_tables"
      referencedColumns: ["id"]
    }
                  ]
                },"restaurant_tables": {
                  Row: {
                    "capacity": number,"code": string,"id": string,"rotation": number,"shape": string,"x": number,"z": number,"zone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity": number,"code": string,"id": string,"rotation": number,"shape": string,"x": number,"z": number,"zone": string
                  }
                  Update: {
                    "capacity"?: number,"code"?: string,"id"?: string,"rotation"?: number,"shape"?: string,"x"?: number,"z"?: number,"zone"?: string
                  }
                  Relationships: [

                  ]
                },"seat_status": {
                  Row: {
                    "period_start": string,"seat_id": string,"state": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "period_start": string,"seat_id": string,"state": string,"updated_at"?: string
                  }
                  Update: {
                    "period_start"?: string,"seat_id"?: string,"state"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "seat_status_seat_id_fkey"
      columns: ["seat_id"]
isOneToOne: false
      referencedRelation: "seats"
      referencedColumns: ["id"]
    }
                  ]
                },"seats": {
                  Row: {
                    "id": string,"label": string,"table_id": string,"x": number,"z": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"label": string,"table_id": string,"x": number,"z": number
                  }
                  Update: {
                    "id"?: string,"label"?: string,"table_id"?: string,"x"?: number,"z"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "seats_table_id_fkey"
      columns: ["table_id"]
isOneToOne: false
      referencedRelation: "restaurant_tables"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "booking_enabled": boolean,"cancel_hours": number,"hold_seconds": number,"id": boolean,"max_active_holds": number,"max_advance_days": number,"max_party": number,"max_seats_per_user": number,"opening_hours": NonNullable<Json>,"rpc_calls_per_minute": number,"slot_minutes": number,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_enabled"?: boolean,"cancel_hours"?: number,"hold_seconds"?: number,"id"?: boolean,"max_active_holds"?: number,"max_advance_days"?: number,"max_party"?: number,"max_seats_per_user"?: number,"opening_hours"?: NonNullable<Json>,"rpc_calls_per_minute"?: number,"slot_minutes"?: number,"timezone"?: string
                  }
                  Update: {
                    "booking_enabled"?: boolean,"cancel_hours"?: number,"hold_seconds"?: number,"id"?: boolean,"max_active_holds"?: number,"max_advance_days"?: number,"max_party"?: number,"max_seats_per_user"?: number,"opening_hours"?: NonNullable<Json>,"rpc_calls_per_minute"?: number,"slot_minutes"?: number,"timezone"?: string
                  }
                  Relationships: [

                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "cancel_reservation":
{ Args: { "id": string }; Returns: Json
                           },
"confirm_reservation":
{ Args: { "hold_ids": (string)[],"idempotency_key": string,"notes": string,"party_size": number }; Returns: Json
                           },
"get_availability":
{ Args: { "date": string,"slot": string }; Returns: Json
                           },
"hold_seats":
{ Args: { "date": string,"seat_ids": (string)[],"slot": string }; Returns: Json
                           },
"release_hold":
{ Args: { "hold_id": string }; Returns: Json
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {

          }
        }
} as const
