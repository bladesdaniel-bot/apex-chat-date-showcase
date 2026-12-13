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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_login_attempts: {
        Row: {
          email: string
          failures: number
          locked_until: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          email: string
          failures?: number
          locked_until?: string | null
          updated_at?: string
        }
        Update: {
          email?: string
          failures?: number
          locked_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string | null
          target_member_id: string | null
          target_table: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_member_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_member_id?: string | null
          target_table?: string | null
        }
        Relationships: []
      }
      banned_identities: {
        Row: {
          area: string | null
          banned_member_id: string | null
          card_fingerprint: string | null
          created_at: string
          device_id: string | null
          email: string | null
          id: string
          id_number_hash: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          area?: string | null
          banned_member_id?: string | null
          card_fingerprint?: string | null
          created_at?: string
          device_id?: string | null
          email?: string | null
          id?: string
          id_number_hash?: string | null
          phone?: string | null
        }
        Update: {
          area?: string | null
          banned_member_id?: string | null
          card_fingerprint?: string | null
          created_at?: string
          device_id?: string | null
          email?: string | null
          id?: string
          id_number_hash?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          audio_path: string | null
          audio_seconds: number | null
          body: string
          chat_id: string
          created_at: string
          id: string
          image_path: string | null
          offsite: boolean
          read_at: string | null
          sender_id: string
          status: Database["public"]["Enums"]["message_status"]
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          audio_seconds?: number | null
          body: string
          chat_id: string
          created_at?: string
          id?: string
          image_path?: string | null
          offsite?: boolean
          read_at?: string | null
          sender_id: string
          status?: Database["public"]["Enums"]["message_status"]
        }
        Update: {
          audio_path?: string | null
          audio_seconds?: number | null
          body?: string
          chat_id?: string
          created_at?: string
          id?: string
          image_path?: string | null
          offsite?: boolean
          read_at?: string | null
          sender_id?: string
          status?: Database["public"]["Enums"]["message_status"]
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_requests: {
        Row: {
          created_at: string
          from_id: string
          id: string
          note: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["request_status"]
          to_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_id: string
          id?: string
          note?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          to_id: string
        }
        Update: {
          created_at?: string
          from_id?: string
          id?: string
          note?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          to_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_requests_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_requests_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          ended_at: string | null
          id: string
          member_a: string
          member_b: string
          request_id: string | null
          started_at: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          id?: string
          member_a: string
          member_b: string
          request_id?: string | null
          started_at?: string
        }
        Update: {
          ended_at?: string | null
          id?: string
          member_a?: string
          member_b?: string
          request_id?: string | null
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chats_member_a_fkey"
            columns: ["member_a"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_member_b_fkey"
            columns: ["member_b"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "chat_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_cleared_chats: {
        Row: {
          chat_id: string
          cleared_at: string
          member_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          cleared_at?: string
          member_id: string
        }
        Update: {
          chat_id?: string
          cleared_at?: string
          member_id?: string
        }
        Relationships: []
      }
      dm_hidden_messages: {
        Row: {
          created_at: string
          member_id: string
          message_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          member_id: string
          message_id: string
        }
        Update: {
          created_at?: string
          member_id?: string
          message_id?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          favorite_id: string
          member_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          favorite_id: string
          member_id: string
        }
        Update: {
          created_at?: string
          favorite_id?: string
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_favorite_id_fkey"
            columns: ["favorite_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      flags: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          id: string
          member_id: string | null
          resolved: boolean
          risk: Database["public"]["Enums"]["risk_level"]
          type: Database["public"]["Enums"]["flag_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          member_id?: string | null
          resolved?: boolean
          risk?: Database["public"]["Enums"]["risk_level"]
          type: Database["public"]["Enums"]["flag_type"]
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          member_id?: string | null
          resolved?: boolean
          risk?: Database["public"]["Enums"]["risk_level"]
          type?: Database["public"]["Enums"]["flag_type"]
        }
        Relationships: [
          {
            foreignKeyName: "flags_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_spots: {
        Row: {
          free_total: number
          free_used: number
          id: number
          paid_total: number
          paid_used_or_held: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          free_total?: number
          free_used?: number
          id?: number
          paid_total?: number
          paid_used_or_held?: number
          updated_at?: string
        }
        Update: {
          free_total?: number
          free_used?: number
          id?: number
          paid_total?: number
          paid_used_or_held?: number
          updated_at?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_support_tickets: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          status: Database["public"]["Enums"]["ticket_status"]
          topic: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          status?: Database["public"]["Enums"]["ticket_status"]
          topic: string
          username?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          status?: Database["public"]["Enums"]["ticket_status"]
          topic?: string
          username?: string | null
        }
        Relationships: []
      }
      hearts: {
        Row: {
          created_at: string
          from_id: string
          note: string | null
          to_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_id: string
          note?: string | null
          to_id: string
        }
        Update: {
          created_at?: string
          from_id?: string
          note?: string | null
          to_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hearts_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hearts_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      location_privacy_settings: {
        Row: {
          id: boolean
          location_hiding_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          location_hiding_enabled?: boolean
        }
        Update: {
          id?: boolean
          location_hiding_enabled?: boolean
        }
        Relationships: []
      }
      maintenance_settings: {
        Row: {
          enabled: boolean
          id: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      member_photos: {
        Row: {
          created_at: string
          id: string
          member_id: string
          path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          path: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          path?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_photos_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_private: {
        Row: {
          birth_date: string | null
          device_ids: string[]
          email: string | null
          gps_at: string | null
          gps_lat: number | null
          gps_lon: number | null
          ip_state_history: NonNullable<Json>
          last_name: string | null
          location_city: string | null
          location_state: string | null
          member_id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          birth_date?: string | null
          device_ids?: string[]
          email?: string | null
          gps_at?: string | null
          gps_lat?: number | null
          gps_lon?: number | null
          ip_state_history?: NonNullable<Json>
          last_name?: string | null
          location_city?: string | null
          location_state?: string | null
          member_id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          device_ids?: string[]
          email?: string | null
          gps_at?: string | null
          gps_lat?: number | null
          gps_lon?: number | null
          ip_state_history?: NonNullable<Json>
          last_name?: string | null
          location_city?: string | null
          location_state?: string | null
          member_id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_private_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_signin_network: {
        Row: {
          city: string | null
          country: string | null
          ip_address: unknown
          member_id: string
          recorded_at: string
          region: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          country?: string | null
          ip_address: unknown
          member_id: string
          recorded_at?: string
          region?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          ip_address?: unknown
          member_id?: string
          recorded_at?: string
          region?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_signin_network_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_signup_network: {
        Row: {
          city: string | null
          country: string | null
          ip_address: unknown
          member_id: string
          recorded_at: string
          region: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          country?: string | null
          ip_address?: unknown
          member_id: string
          recorded_at?: string
          region?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          ip_address?: unknown
          member_id?: string
          recorded_at?: string
          region?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_signup_network_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          age_group: Database["public"]["Enums"]["age_group"] | null
          bio: string | null
          body_type: string | null
          city: string | null
          created_at: string
          first_name: string | null
          founding_badge: boolean
          gender: string | null
          here_for: Database["public"]["Enums"]["here_for"]
          hidden_from_browse: boolean
          id: string
          last_active: string
          location_hidden: boolean
          location_verified_at: string | null
          looking_for: string | null
          looking_to_meet: string | null
          photo_path: string | null
          selfie_path: string | null
          selfie_taken_at: string | null
          show_city_or_state: Database["public"]["Enums"]["location_display"]
          state: string | null
          status: Database["public"]["Enums"]["member_status"]
          username: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          age_group?: Database["public"]["Enums"]["age_group"] | null
          bio?: string | null
          body_type?: string | null
          city?: string | null
          created_at?: string
          first_name?: string | null
          founding_badge?: boolean
          gender?: string | null
          here_for?: Database["public"]["Enums"]["here_for"]
          hidden_from_browse?: boolean
          id: string
          last_active?: string
          location_hidden?: boolean
          location_verified_at?: string | null
          looking_for?: string | null
          looking_to_meet?: string | null
          photo_path?: string | null
          selfie_path?: string | null
          selfie_taken_at?: string | null
          show_city_or_state?: Database["public"]["Enums"]["location_display"]
          state?: string | null
          status?: Database["public"]["Enums"]["member_status"]
          username: string
          verified?: boolean
        }
        Update: {
          age_group?: Database["public"]["Enums"]["age_group"] | null
          bio?: string | null
          body_type?: string | null
          city?: string | null
          created_at?: string
          first_name?: string | null
          founding_badge?: boolean
          gender?: string | null
          here_for?: Database["public"]["Enums"]["here_for"]
          hidden_from_browse?: boolean
          id?: string
          last_active?: string
          location_hidden?: boolean
          location_verified_at?: string | null
          looking_for?: string | null
          looking_to_meet?: string | null
          photo_path?: string | null
          selfie_path?: string | null
          selfie_taken_at?: string | null
          show_city_or_state?: Database["public"]["Enums"]["location_display"]
          state?: string | null
          status?: Database["public"]["Enums"]["member_status"]
          username?: string
          verified?: boolean
        }
        Relationships: []
      }
      messages: {
        Row: {
          audio_path: string | null
          audio_seconds: number | null
          body: string
          created_at: string
          id: string
          image_path: string | null
          room_id: string
          sender_id: string
          status: Database["public"]["Enums"]["message_status"]
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          audio_seconds?: number | null
          body: string
          created_at?: string
          id?: string
          image_path?: string | null
          room_id: string
          sender_id: string
          status?: Database["public"]["Enums"]["message_status"]
        }
        Update: {
          audio_path?: string | null
          audio_seconds?: number | null
          body?: string
          created_at?: string
          id?: string
          image_path?: string | null
          room_id?: string
          sender_id?: string
          status?: Database["public"]["Enums"]["message_status"]
        }
        Relationships: [
          {
            foreignKeyName: "messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_disputes: {
        Row: {
          amount_cents: number | null
          closed_at: string | null
          created_at: string
          environment: string
          id: string
          member_id: string | null
          reason: string | null
          status: string
          stripe_charge_id: string | null
          stripe_dispute_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          closed_at?: string | null
          created_at?: string
          environment?: string
          id?: string
          member_id?: string | null
          reason?: string | null
          status?: string
          stripe_charge_id?: string | null
          stripe_dispute_id: string
        }
        Update: {
          amount_cents?: number | null
          closed_at?: string | null
          created_at?: string
          environment?: string
          id?: string
          member_id?: string | null
          reason?: string | null
          status?: string
          stripe_charge_id?: string | null
          stripe_dispute_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_disputes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_views: {
        Row: {
          day: string
          viewed_at: string
          viewed_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          day?: string
          viewed_at?: string
          viewed_id: string
          viewer_id: string
        }
        Update: {
          day?: string
          viewed_at?: string
          viewed_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_views_viewed_id_fkey"
            columns: ["viewed_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          member_id: string
          p256dh: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          member_id: string
          p256dh: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          member_id?: string
          p256dh?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          clip_id: string | null
          created_at: string
          desired_outcome: string | null
          id: string
          location: string | null
          message_ids: string[]
          notes: string | null
          reason: string
          reported_id: string
          reporter_id: string
          resolved: boolean
        }
        ComputedFields: never
        Insert: {
          clip_id?: string | null
          created_at?: string
          desired_outcome?: string | null
          id?: string
          location?: string | null
          message_ids?: string[]
          notes?: string | null
          reason: string
          reported_id: string
          reporter_id: string
          resolved?: boolean
        }
        Update: {
          clip_id?: string | null
          created_at?: string
          desired_outcome?: string | null
          id?: string
          location?: string | null
          message_ids?: string[]
          notes?: string | null
          reason?: string
          reported_id?: string
          reporter_id?: string
          resolved?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "reports_reported_id_fkey"
            columns: ["reported_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      room_bans: {
        Row: {
          by_id: string
          created_at: string
          id: string
          kind: string
          member_id: string
          room_id: string
          until: string
        }
        ComputedFields: never
        Insert: {
          by_id: string
          created_at?: string
          id?: string
          kind: string
          member_id: string
          room_id: string
          until: string
        }
        Update: {
          by_id?: string
          created_at?: string
          id?: string
          kind?: string
          member_id?: string
          room_id?: string
          until?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_bans_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_bans_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_members: {
        Row: {
          joined_at: string
          last_seen: string
          member_id: string
          presence: Database["public"]["Enums"]["presence_status"]
          room_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          last_seen?: string
          member_id: string
          presence?: Database["public"]["Enums"]["presence_status"]
          room_id: string
        }
        Update: {
          joined_at?: string
          last_seen?: string
          member_id?: string
          presence?: Database["public"]["Enums"]["presence_status"]
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          age_group: Database["public"]["Enums"]["age_group"] | null
          city: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          state: string | null
          type: Database["public"]["Enums"]["room_type"]
        }
        ComputedFields: never
        Insert: {
          age_group?: Database["public"]["Enums"]["age_group"] | null
          city?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          state?: string | null
          type: Database["public"]["Enums"]["room_type"]
        }
        Update: {
          age_group?: Database["public"]["Enums"]["age_group"] | null
          city?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          state?: string | null
          type?: Database["public"]["Enums"]["room_type"]
        }
        Relationships: []
      }
      site_visits: {
        Row: {
          created_at: string
          day: string
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          visitor_hash: string
        }
        Update: {
          created_at?: string
          day?: string
          visitor_hash?: string
        }
        Relationships: []
      }
      staff_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["staff_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["staff_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["staff_role"]
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          card_brand: string | null
          card_last4: string | null
          created_at: string
          current_period_end: string | null
          environment: string
          holds_founding_spot: boolean
          id: string
          member_id: string
          plan: string
          price_cents: number
          price_id: string | null
          reminder_sent_for: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_ends: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          card_brand?: string | null
          card_last4?: string | null
          created_at?: string
          current_period_end?: string | null
          environment?: string
          holds_founding_spot?: boolean
          id?: string
          member_id: string
          plan: string
          price_cents?: number
          price_id?: string | null
          reminder_sent_for?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends?: string | null
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          card_brand?: string | null
          card_last4?: string | null
          created_at?: string
          current_period_end?: string | null
          environment?: string
          holds_founding_spot?: boolean
          id?: string
          member_id?: string
          plan?: string
          price_cents?: number
          price_id?: string | null
          reminder_sent_for?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_ends?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      support_replies: {
        Row: {
          author_id: string
          created_at: string
          from_staff: boolean
          id: string
          message: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          from_staff?: boolean
          id?: string
          message: string
          ticket_id: string
        }
        Update: {
          author_id?: string
          created_at?: string
          from_staff?: boolean
          id?: string
          message?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_replies_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          created_at: string
          id: string
          member_id: string
          message: string
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_number: number
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_id: string
          message: string
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_number?: number
          topic: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          member_id?: string
          message?: string
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_number?: number
          topic?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      trial_claims: {
        Row: {
          created_at: string
          id_number_hash: string | null
          member_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id_number_hash?: string | null
          member_id: string
        }
        Update: {
          created_at?: string
          id_number_hash?: string | null
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trial_claims_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_settings: {
        Row: {
          id: boolean
          id_required: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          id_required?: boolean
          updated_at?: string
        }
        Update: {
          id?: boolean
          id_required?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      verifications: {
        Row: {
          birth_date: string | null
          created_at: string
          id: string
          id_number_hash: string | null
          id_photo_path: string | null
          member_id: string
          reviewed_at: string | null
          reviewer_id: string | null
          selfie_path: string | null
          status: Database["public"]["Enums"]["verification_status"]
          type: Database["public"]["Enums"]["verification_type"]
        }
        ComputedFields: never
        Insert: {
          birth_date?: string | null
          created_at?: string
          id?: string
          id_number_hash?: string | null
          id_photo_path?: string | null
          member_id: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          selfie_path?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          type?: Database["public"]["Enums"]["verification_type"]
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          id?: string
          id_number_hash?: string | null
          id_photo_path?: string | null
          member_id?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          selfie_path?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          type?: Database["public"]["Enums"]["verification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "verifications_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_clips: {
        Row: {
          created_at: string
          delete_after: string
          file_path: string
          flagged: boolean
          id: string
          length_seconds: number
          room_id: string | null
          speaker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delete_after?: string
          file_path: string
          flagged?: boolean
          id?: string
          length_seconds?: number
          room_id?: string | null
          speaker_id: string
        }
        Update: {
          created_at?: string
          delete_after?: string
          file_path?: string
          flagged?: boolean
          id?: string
          length_seconds?: number
          room_id?: string | null
          speaker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_clips_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_clips_speaker_id_fkey"
            columns: ["speaker_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      active_rooms: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: number
          age_group: Database["public"]["Enums"]["age_group"]
          city: string
          name: string
          room_id: string
          state: string
          type: Database["public"]["Enums"]["room_type"]
        }[]
      }
      age_group_for: {
        Args: { _birth: string }
        Returns: Database["public"]["Enums"]["age_group"]
      }
      can_post_in_room: {
        Args: { _room_id: string; _user_id: string }
        Returns: boolean
      }
      claim_free_founding_spot: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      grant_free_founding: { Args: { _member: string }; Returns: boolean }
      has_room_ban: {
        Args: { _kind: string; _room_id: string; _user_id: string }
        Returns: boolean
      }
      has_staff_role: {
        Args: {
          _role: Database["public"]["Enums"]["staff_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_verified_location: { Args: { _user_id: string }; Returns: boolean }
      hold_paid_founding_spot: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_admin_or_owner: { Args: { _user_id: string }; Returns: boolean }
      is_blocked_between: { Args: { _a: string; _b: string }; Returns: boolean }
      is_chat_member: {
        Args: { _chat_id: string; _user_id: string }
        Returns: boolean
      }
      is_in_room: {
        Args: { _room_id: string; _user_id: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      is_verified_member: { Args: { _user_id: string }; Returns: boolean }
      log_staff_action: {
        Args: { _action: string; _details?: Json; _target_member: string }
        Returns: undefined
      }
      mark_chat_read: { Args: { _chat_id: string }; Returns: number }
      member_cards: {
        Args: { _ids: string[] }
        Returns: {
          city: string
          here_for: Database["public"]["Enums"]["here_for"]
          id: string
          is_staff: boolean
          photo_path: string
          state: string
          username: string
          verified: boolean
        }[]
      }
      open_city_room: {
        Args: {
          _age: Database["public"]["Enums"]["age_group"]
          _city: string
          _state: string
        }
        Returns: string
      }
      owns_ticket: {
        Args: { _ticket_id: string; _user_id: string }
        Returns: boolean
      }
      refresh_age_groups: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      release_paid_founding_spot: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      room_open_to: {
        Args: { _room_id: string; _user_id: string }
        Returns: boolean
      }
      unread_dm_count: { Args: Record<PropertyKey, never>; Returns: number }
    }
    Enums: {
      age_group: "18-24" | "25-34" | "35-44" | "45-54" | "55+" | "55-64" | "65+"
      flag_type: "location" | "spam" | "scam" | "voice" | "banned_match"
      here_for: "dating" | "friends" | "just_chatting"
      location_display: "city" | "state"
      member_status: "active" | "on_hold" | "locked" | "banned" | "paused"
      message_status: "posted" | "hidden" | "held"
      presence_status: "online" | "away"
      request_status: "pending" | "accepted" | "declined"
      risk_level: "low" | "medium" | "high"
      room_type: "interest" | "city_age"
      staff_role: "owner" | "admin" | "moderator"
      ticket_status: "open" | "waiting_on_member" | "solved"
      verification_status: "pending" | "approved" | "rejected"
      verification_type: "sign_up" | "re_verify"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      age_group: ["18-24", "25-34", "35-44", "45-54", "55+", "55-64", "65+"],
      flag_type: ["location", "spam", "scam", "voice", "banned_match"],
      here_for: ["dating", "friends", "just_chatting"],
      location_display: ["city", "state"],
      member_status: ["active", "on_hold", "locked", "banned", "paused"],
      message_status: ["posted", "hidden", "held"],
      presence_status: ["online", "away"],
      request_status: ["pending", "accepted", "declined"],
      risk_level: ["low", "medium", "high"],
      room_type: ["interest", "city_age"],
      staff_role: ["owner", "admin", "moderator"],
      ticket_status: ["open", "waiting_on_member", "solved"],
      verification_status: ["pending", "approved", "rejected"],
      verification_type: ["sign_up", "re_verify"],
    },
  },
} as const
