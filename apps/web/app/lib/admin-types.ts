export type ProfileRole = "customer" | "seller" | "courier" | "admin";

export type UserProfile = {
  id: string;
  email: string | null;
  display_name: string | null;
  role: ProfileRole;
  seller_profile_id: string | null;
  courier_application_id: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminStats = {
  products_total: number;
  products_published: number;
  categories_total: number;
  categories_active: number;
  orders_total: number;
  orders_open: number;
  orders_delivered: number;
  users_total: number;
  seller_applications_pending: number;
  courier_applications_pending: number;
  product_submissions_pending: number;
  quality_checks_pending: number;
  delivery_missions_open: number;
  audit_events_total: number;
  cod_collected_mga: number;
};

export type AdminProduct = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  product_type: string;
  origin: string;
  price_mga: number | null;
  compare_at_price_mga: number | null;
  discount_percent: number;
  currency: string;
  stock_quantity: number;
  status: string;
  cover_image_url: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  is_demo: boolean;
  is_featured: boolean;
};

export type AdminProductImage = {
  id: string;
  url: string;
  alt_text: string | null;
  sort_order: number;
  is_cover: boolean;
};

export type AdminProductVariant = {
  id: string;
  name: string;
  sku: string | null;
  stock_quantity: number;
  sort_order: number;
};

export type AdminProductDetail = {
  product: AdminProduct;
  images: AdminProductImage[];
  variants: AdminProductVariant[];
};

export type AdminCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
};

export type AdminSellerApplication = {
  id: string;
  reference: string;
  business_name: string;
  contact_name: string;
  phone: string;
  email: string | null;
  activity: string;
  product_types: string;
  origin_description: string;
  stock_capacity: string;
  notes: string | null;
  pilot_zone: string;
  status: string;
  applicant_user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminCourierApplication = {
  id: string;
  reference: string;
  full_name: string;
  phone: string;
  email: string | null;
  transport: string;
  zones: string;
  availability: string;
  experience: string | null;
  pilot_zone: string;
  status: string;
  applicant_user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminSellerProfile = {
  id: string;
  application_id: string | null;
  display_name: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type AdminOrder = {
  id: string;
  reference: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  pilot_zone: string;
  total_mga: number;
  currency: string;
  payment_method: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type AdminOrderItem = {
  order_id: string;
  quantity: number;
};

export type AdminOrderDetailItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  seller_profile_id: string | null;
  title_snapshot: string;
  unit_price_mga: number;
  quantity: number;
  origin_snapshot: string;
  created_at: string;
};

export type AdminProductSubmission = {
  id: string;
  seller_profile_id: string | null;
  title: string;
  short_description: string | null;
  description: string | null;
  category_id: string | null;
  product_type: string;
  origin: string;
  price_mga: number | null;
  stock_quantity: number;
  status: string;
  submitted_at: string | null;
  created_at: string;
  product_id: string | null;
  product_submission_images?: Array<{
    id: string;
    url: string;
    alt_text: string | null;
    sort_order: number;
    is_cover: boolean;
  }>;
  quality_checks?: Array<{
    result: string;
    findings: string | null;
    reviewed_at: string | null;
    created_at: string;
  }>;
};

export type AdminQualityCheck = {
  id: string;
  product_submission_id: string;
  result: string;
  findings: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type AdminDeliveryMission = {
  id: string;
  order_id: string;
  courier_application_id: string | null;
  status: string;
  cod_collected_mga: number | null;
  assigned_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminOrderStatusHistory = {
  id: string;
  order_id: string;
  from_status: string | null;
  to_status: string;
  changed_by: string | null;
  source: string;
  reason: string | null;
  created_at: string;
};

export type AdminAuditEvent = {
  id: string;
  actor_id: string | null;
  entity_type: string;
  entity_id: string;
  action: string;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export const PROFILE_ROLE_LABELS: Record<ProfileRole, string> = {
  customer: "Client",
  seller: "Vendeur",
  courier: "Livreur",
  admin: "Administrateur",
};

export const PRODUCT_STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  in_review: "En vérification",
  needs_changes: "À corriger",
  approved: "Validé",
  published: "Publié",
  suspended: "Suspendu",
  archived: "Archivé",
};

export const ORIGIN_LABELS: Record<string, string> = {
  made_in_madagascar: "Fabriqué à Madagascar",
  transformed_in_madagascar: "Transformé à Madagascar",
  imported: "Importé",
  to_confirm: "Origine à confirmer",
};

export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  received: "Reçue",
  under_review: "En cours d'examen",
  needs_information: "Informations demandées",
  approved: "Approuvée",
  rejected: "Rejetée",
  withdrawn: "Retirée",
};

export const SELLER_PROFILE_STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  active: "Actif",
  suspended: "Suspendu",
  closed: "Clôturé",
};

export const SUBMISSION_STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  submitted: "Soumise",
  quality_review: "En contrôle qualité",
  needs_changes: "À corriger",
  approved: "Validée",
  published: "Publiée",
  rejected: "Rejetée",
  suspended: "Suspendue",
};

export const QUALITY_RESULT_LABELS: Record<string, string> = {
  pending: "En attente",
  approved: "Approuvé",
  rejected: "Rejeté",
  needs_correction: "À corriger",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  draft: "En attente",
  confirmed: "Confirmée",
  quality_control: "Contrôle qualité",
  prepared: "En préparation",
  assigned: "Prête à expédier",
  out_for_delivery: "En livraison",
  delivered: "Livrée",
  payment_received: "Paiement reçu",
  refunded: "Remboursée",
  cancelled: "Annulée",
  disputed: "Litige",
};

export const DELIVERY_STATUS_LABELS: Record<string, string> = {
  unassigned: "Non assignée",
  assigned: "Assignée",
  accepted: "Acceptée",
  picked_up: "Récupérée",
  in_transit: "En transit",
  delivered: "Livrée",
  failed: "Échec",
  cancelled: "Annulée",
};
