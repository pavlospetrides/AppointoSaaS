
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "public": {
          Tables: {
            "booking_settings": {
                  Row: {
                    "business_id": string,"cancellation_cutoff_minutes": number,"created_at": string,"horizon_days": number,"id": string,"lead_minutes": number,"policy_version": number,"slot_step_minutes": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"cancellation_cutoff_minutes"?: number,"created_at"?: string,"horizon_days"?: number,"id"?: string,"lead_minutes"?: number,"policy_version"?: number,"slot_step_minutes"?: number,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"cancellation_cutoff_minutes"?: number,"created_at"?: string,"horizon_days"?: number,"id"?: string,"lead_minutes"?: number,"policy_version"?: number,"slot_step_minutes"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_settings_business_id_fkey"
      columns: ["business_id"]
isOneToOne: true
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"business_media": {
                  Row: {
                    "approved": boolean,"business_id": string,"byte_size": number,"created_at": string,"id": string,"mime_type": string,"object_key": string,"sort_order": number,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved"?: boolean,"business_id": string,"byte_size"?: number,"created_at"?: string,"id"?: string,"mime_type"?: string,"object_key": string,"sort_order"?: number,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "approved"?: boolean,"business_id"?: string,"byte_size"?: number,"created_at"?: string,"id"?: string,"mime_type"?: string,"object_key"?: string,"sort_order"?: number,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_media_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"business_members": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"role": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"role": string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"role"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_members_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"businesses": {
                  Row: {
                    "active": boolean,"category_id": string,"created_at": string,"created_by": string,"description": string,"id": string,"name": string,"public_contact": NonNullable<Json>,"slug": string,"status": string,"updated_at": string,"verification_state": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category_id": string,"created_at"?: string,"created_by": string,"description"?: string,"id"?: string,"name": string,"public_contact"?: NonNullable<Json>,"slug": string,"status"?: string,"updated_at"?: string,"verification_state"?: string
                  }
                  Update: {
                    "active"?: boolean,"category_id"?: string,"created_at"?: string,"created_by"?: string,"description"?: string,"id"?: string,"name"?: string,"public_contact"?: NonNullable<Json>,"slug"?: string,"status"?: string,"updated_at"?: string,"verification_state"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "businesses_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "businesses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"id": string,"labels": NonNullable<Json>,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"labels": NonNullable<Json>,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"labels"?: NonNullable<Json>,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"closures": {
                  Row: {
                    "business_id": string,"created_at": string,"ends_at": string,"id": string,"location_id": string,"reason": string,"starts_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"ends_at": string,"id"?: string,"location_id": string,"reason"?: string,"starts_at": string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"ends_at"?: string,"id"?: string,"location_id"?: string,"reason"?: string,"starts_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "closures_business_id_location_id_fkey"
      columns: ["business_id","location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "business_id": string,"created_at": string,"expires_at": string,"id": string,"invited_by": string,"invited_email": string,"redeemed_at": string | null,"redeemed_by": string | null,"role": string,"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"expires_at"?: string,"id"?: string,"invited_by": string,"invited_email": string,"redeemed_at"?: string | null,"redeemed_by"?: string | null,"role": string,"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string,"invited_email"?: string,"redeemed_at"?: string | null,"redeemed_by"?: string | null,"role"?: string,"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_redeemed_by_fkey"
      columns: ["redeemed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"location_hours": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"local_end": string,"local_start": string,"location_id": string,"updated_at": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"local_end": string,"local_start": string,"location_id": string,"updated_at"?: string,"weekday": number
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"local_end"?: string,"local_start"?: string,"location_id"?: string,"updated_at"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "location_hours_business_id_location_id_fkey"
      columns: ["business_id","location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "active": boolean,"address": string,"business_id": string,"city": string,"created_at": string,"district": string,"id": string,"latitude": number | null,"longitude": number | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"address": string,"business_id": string,"city": string,"created_at"?: string,"district": string,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"address"?: string,"business_id"?: string,"city"?: string,"created_at"?: string,"district"?: string,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "locations_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"locale": string,"phone": string | null,"preferences": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id": string,"locale"?: string,"phone"?: string | null,"preferences"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"locale"?: string,"phone"?: string | null,"preferences"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"service_locations": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"location_id": string,"service_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"location_id": string,"service_id": string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"location_id"?: string,"service_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_locations_business_id_location_id_fkey"
      columns: ["business_id","location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "service_locations_business_id_service_id_fkey"
      columns: ["business_id","service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"services": {
                  Row: {
                    "active": boolean,"buffer_after_minutes": number,"buffer_before_minutes": number,"business_id": string,"category_id": string,"created_at": string,"description": string,"duration_minutes": number,"id": string,"name": string,"price_cents": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"buffer_after_minutes"?: number,"buffer_before_minutes"?: number,"business_id": string,"category_id": string,"created_at"?: string,"description"?: string,"duration_minutes": number,"id"?: string,"name": string,"price_cents": number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"buffer_after_minutes"?: number,"buffer_before_minutes"?: number,"business_id"?: string,"category_id"?: string,"created_at"?: string,"description"?: string,"duration_minutes"?: number,"id"?: string,"name"?: string,"price_cents"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "services_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "services_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "active": boolean,"business_id": string,"created_at": string,"id": string,"public_name": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"business_id": string,"created_at"?: string,"id"?: string,"public_name": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"business_id"?: string,"created_at"?: string,"id"?: string,"public_name"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_hours": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"local_end": string,"local_start": string,"location_id": string,"staff_id": string,"updated_at": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"local_end": string,"local_start": string,"location_id": string,"staff_id": string,"updated_at"?: string,"weekday": number
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"local_end"?: string,"local_start"?: string,"location_id"?: string,"staff_id"?: string,"updated_at"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_hours_business_id_staff_id_location_id_fkey"
      columns: ["business_id","staff_id","location_id"]
isOneToOne: false
      referencedRelation: "staff_locations"
      referencedColumns: ["business_id","staff_id","location_id"]
    }
                  ]
                },"staff_locations": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"location_id": string,"staff_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"location_id": string,"staff_id": string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"location_id"?: string,"staff_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_locations_business_id_location_id_fkey"
      columns: ["business_id","location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "staff_locations_business_id_staff_id_fkey"
      columns: ["business_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"staff_services": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"service_id": string,"staff_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"service_id": string,"staff_id": string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"service_id"?: string,"staff_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_services_business_id_service_id_fkey"
      columns: ["business_id","service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "staff_services_business_id_staff_id_fkey"
      columns: ["business_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"staff_time_off": {
                  Row: {
                    "business_id": string,"created_at": string,"ends_at": string,"id": string,"reason": string,"staff_id": string,"starts_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"ends_at": string,"id"?: string,"reason"?: string,"staff_id": string,"starts_at": string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"ends_at"?: string,"id"?: string,"reason"?: string,"staff_id"?: string,"starts_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_time_off_business_id_staff_id_fkey"
      columns: ["business_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["business_id","id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "acknowledge_media_cleanup":
{ Args: { "object_path": string }; Returns: undefined
                           },
"begin_business_onboarding":
{ Args: { "business_name": string,"category": string }; Returns: string
                           },
"commit_business_media":
{ Args: { "actor": string,"actor_session": string,"business": string,"byte_size": number,"kind": string,"media": string,"mime_type": string,"object_path": string }; Returns: Json
                           },
"create_business_invitation":
{ Args: { "business": string,"recipient": string,"requested_role": string }; Returns: Json
                           },
"get_business_media":
{ Args: { "media": string }; Returns: Json
                           },
"get_my_access":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_operational_workspace":
{ Args: { "business": string }; Returns: Json
                           },
"get_owner_business":
{ Args: { "business": string }; Returns: Json
                           },
"get_public_business":
{ Args: { "business_slug": string }; Returns: Json
                           },
"list_media_cleanup":
{ Args: { "page_limit"?: number }; Returns: Json
                           },
"list_public_businesses":
{ Args: { "category_filter"?: string,"city_filter"?: string,"page_limit"?: number,"page_offset"?: number,"search_text"?: string }; Returns: Json
                           },
"list_public_categories":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"redeem_business_invitation":
{ Args: { "raw_token": string }; Returns: string
                           },
"remove_business_media":
{ Args: { "actor": string,"actor_session": string,"business": string,"media": string }; Returns: Json
                           },
"remove_operational_exception":
{ Args: { "business": string,"exception": string,"kind": string }; Returns: undefined
                           },
"replace_weekly_hours":
{ Args: { "business": string,"intervals": Json,"location": string,"staff_member": string }; Returns: undefined
                           },
"request_business_publication":
{ Args: { "business": string }; Returns: undefined
                           },
"reserve_business_media_upload":
{ Args: { "actor": string,"actor_session": string,"business": string,"byte_size": number,"kind": string,"media": string,"mime_type": string,"object_path": string }; Returns: undefined
                           },
"revoke_business_member":
{ Args: { "business": string,"member": string }; Returns: undefined
                           },
"save_booking_settings":
{ Args: { "business": string,"settings": Json }; Returns: number
                           },
"save_business_profile":
{ Args: { "business": string,"profile": Json }; Returns: Json
                           },
"save_operational_exception":
{ Args: { "business": string,"definition": Json,"exception": string }; Returns: string
                           },
"save_operational_service":
{ Args: { "business": string,"definition": Json,"service": string }; Returns: string
                           },
"save_operational_staff":
{ Args: { "business": string,"definition": Json,"staff_member": string }; Returns: string
                           },
"search_available_appointments":
{ Args: { "filters": Json }; Returns: Json
                           },
"unpublish_business":
{ Args: { "business": string }; Returns: undefined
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
