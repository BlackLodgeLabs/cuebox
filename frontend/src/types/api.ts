export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_CSV_FORMAT"
  | "WATCHLIST_SIZE_EXCEEDED"
  | "NO_PREFERENCE_CONFLICT"
  | "ENRICHMENT_NOT_READY"
  | "INSUFFICIENT_CANDIDATES"
  | "PROVIDER_ERROR"
  | "UNPROCESSABLE"
  | "INTERNAL_ERROR";

export interface ErrorDetail {
  field: string;
  message: string;
}

export interface ErrorBody {
  code: ErrorCode;
  message: string;
  details?: ErrorDetail[] | null;
}

export interface ErrorResponse {
  error: ErrorBody;
}

export type HealthStatus = "ok" | "error";

export interface HealthProviders {
  embedding: HealthStatus;
  semantic_enrichment: HealthStatus;
  ranking: HealthStatus;
}

export interface HealthResponse {
  status: "ok";
  database: HealthStatus;
  providers: HealthProviders;
  version: string;
}

export interface Pagination {
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

export type ImportJobStatus = "running" | "complete" | "failed";

export interface ImportFailureSummaryItem {
  letterboxd_uri: string;
  reason: string;
}

export interface ImportJobResponse {
  job_id: string;
  status: ImportJobStatus;
  created_at: string;
}

export interface ImportStatusResponse {
  job_id: string;
  status: ImportJobStatus;
  total_films: number | null;
  processed_films: number;
  failed_films: number;
  duplicate_films: number;
  failure_summary: ImportFailureSummaryItem[] | null;
  created_at: string;
  completed_at: string | null;
}

export type FilmStatus = "active" | "pending_watch_review" | "watched" | "archived";

export interface FilmWatch {
  id: string;
  score: number | null;
  watched_at: string | null;
  notes: string | null;
  source: "manual" | "rss" | "letterboxd_import";
  is_pending: boolean;
  created_at: string;
  updated_at: string;
}

export interface FilmSummary {
  id: string;
  title: string;
  year: number | null;
  letterboxd_uri: string;
  status: FilmStatus;
  enrichment_status: string;
  tmdb_id?: number | null;
  poster_url: string | null;
  director: string | null;
  runtime: number | null;
  genres: string[];
  backdrop_url: string | null;
  synopsis?: string | null;
  tones?: string[];
  emotional_outcomes?: string[];
  latest_score: number | null;
  created_at: string;
  updated_at: string;
  removed_at?: string | null;
  latest_watched_at?: string | null;
  watch_review_incomplete?: boolean;
  pending_watch?: FilmWatch | null;
}

export interface SimilarFilm extends FilmSummary {
  semantic_line: string | null;
}

/** Daily home hero. `now_playing` is empty when the hero fell back to the watchlist. */
export interface HomeFeature {
  uk_date: string;
  source: "services" | "watchlist" | "empty";
  film: FilmSummary | null;
  now_playing: FilmSummary[];
}

export interface SetFilmStatusRequest {
  status: FilmStatus;
}

export type WatchlistTab = "active" | "watched" | "archived";

export interface FilmCastMember {
  name: string;
  character: string | null;
}

export interface FilmMetadataBlock {
  tmdb_id: number | null;
  imdb_id: string | null;
  original_title: string | null;
  runtime: number | null;
  synopsis: string | null;
  genres: string[];
  keywords: string[];
  original_language: string | null;
  country: string | null;
  director: string | null;
  writers: string[];
  cast: FilmCastMember[];
  studios: string[];
  tmdb_rating: number | null;
  rotten_tomatoes_score: number | null;
  letterboxd_rating: number | null;
  poster_url: string | null;
  backdrop_url: string | null;
  match_confidence: number | null;
  metadata_source: string | null;
}

export interface SemanticProfileBlock {
  subgenres: string[];
  themes: string[];
  tones: string[];
  visual_descriptors: string[];
  emotional_outcomes: string[];
  viewing_contexts: string[];
  complexity: number | null;
  pacing: number | null;
  energy: number | null;
  obscurity: number | null;
  semantic_summary: string | null;
  semantic_version: string;
  generated_by_model: string;
  generated_at: string;
}

export interface FilmDetail {
  id: string;
  title: string;
  year: number | null;
  letterboxd_uri: string;
  status: FilmStatus;
  enrichment_status: string;
  metadata: FilmMetadataBlock | null;
  semantic_profile: SemanticProfileBlock | null;
  watches: FilmWatch[];
  created_at: string;
  updated_at: string;
}

export interface WatchProviderItem {
  provider_id: number;
  provider_name: string;
  logo_url: string | null;
  display_priority: number;
  /** True when this provider is one of the user's saved services. */
  subscribed?: boolean;
}

export type WatchProviderCategoryType = "flatrate" | "rent" | "buy" | "ads";

export interface WatchProviderCategory {
  type: WatchProviderCategoryType;
  label: "Stream" | "Rent" | "Buy" | "Free with Ads";
  providers: WatchProviderItem[];
}

export interface FilmWatchProvidersResponse {
  film_id: string;
  tmdb_id: number;
  country_code: string;
  link: string | null;
  categories: WatchProviderCategory[];
}

export interface FilmTrailer {
  url: string | null;
  name: string | null;
  site: string | null;
}

export interface TmdbFilm {
  tmdb_id: number;
  title: string;
  year: number | null;
  overview: string | null;
  backdrop_url: string | null;
  poster_url: string | null;
  genres: string[];
  runtime: number | null;
  director: string | null;
  tmdb_rating: number | null;
  trailer_url: string | null;
  film_id: string | null;
  status: FilmStatus | null;
}

export interface CandidatePayload {
  tmdb_id: number;
  title: string;
  year: number | null;
  director: string | null;
  poster_url: string | null;
}

export interface ReviewRequiredFilm {
  film_id: string;
  title: string;
  year: number | null;
  letterboxd_uri: string;
  review_id: string;
  review_type: "tmdb_match" | "letterboxd_uri";
  candidate_tmdb_id: number;
  confidence_score: number;
  candidate_payload: CandidatePayload;
  created_at: string;
}

export interface ReviewActionResponse {
  review_id: string;
  film_id: string;
  review_status: "accepted" | "rejected";
  reviewed_at: string;
}

export interface TmdbSearchResultItem {
  tmdb_id: number;
  title: string;
  original_title: string;
  year: number | null;
  overview: string | null;
  poster_url: string | null;
}

export interface TmdbSearchResponse {
  data: TmdbSearchResultItem[];
  pagination: Pagination;
}

export interface TmdbSearchParams {
  q: string;
  year?: number;
  page?: number;
  limit?: number;
}

export interface RematchResponse {
  film_id: string;
  enrichment_status: string;
}

export interface WatchlistAddRequest {
  tmdb_id: number;
}

export interface WatchlistAddResponse {
  film_id: string;
  enrichment_status?: string | null;
  already_on_watchlist?: boolean;
  restored?: boolean;
  review_id?: string | null;
}

export interface ResolveLetterboxdRequest {
  letterboxd_uri: string;
}

export interface SyncFilmSummary {
  film_id: string;
  title: string;
  year: number | null;
}

export interface SyncCsvResponse {
  added: number;
  unchanged: number;
  failed: number;
  added_films: SyncFilmSummary[];
}

export interface SyncWatchedFailure {
  title: string;
  year: number | null;
  letterboxd_uri: string;
  reason: string;
}

export interface SyncWatchedResponse {
  films_seen: number;
  films_created: number;
  watches_created: number;
  watches_skipped_duplicate: number;
  pending_review: number;
  enrichment_job_id: string | null;
  failures: SyncWatchedFailure[];
}

export interface SyncRssConfigResponse {
  username: string;
  polling_interval_seconds: number;
  configured_at: string;
}

export interface SyncRssStatusResponse {
  configured: boolean;
  username: string | null;
  polling_interval_seconds: number;
  last_polled_at: string | null;
  last_poll_status: "success" | "error" | null;
  events_processed_last_poll: number | null;
}

export type RuntimePreference = "le_90" | "le_120" | "le_150" | "any";
export type ViewingContext = "solo" | "with_others";
export type ThinkingEffort = "brain_off" | "decent_plot" | "complex_puzzle";
export type PacingPreference =
  | "slow_burn"
  | "balanced"
  | "fast_paced"
  | "no_preference";
export type EraPreference =
  | "current"
  | "modern_classics"
  | "vintage"
  | "no_preference";
export type SubtitlePreference = "yes" | "no" | "no_preference";
export type ObscurityPreference =
  | "mainstream"
  | "hidden_gems"
  | "obscure"
  | "no_preference";

export interface Questionnaire {
  genres: string[];
  runtime: RuntimePreference;
  viewing_context: ViewingContext;
  thinking_effort: ThinkingEffort;
  pacing: PacingPreference;
  emotional_outcomes: string[];
  visual_tonal_vibes: string[];
  era: EraPreference;
  subtitle_preference: SubtitlePreference;
  obscurity_preference: ObscurityPreference;
}

export interface CreateRecommendationRequest {
  questionnaire: Questionnaire;
  notes?: string;
}

export interface FilmExplanation {
  why_it_matches: string;
  why_it_matches_short?: string | null;
  most_influential_factors: string[];
  why_it_beat_alternatives: string | null;
  caveats: string | null;
}

export interface FilmResult {
  film_id: string;
  title: string;
  year: number | null;
  runtime: number | null;
  director: string | null;
  synopsis: string | null;
  letterboxd_rating: number | null;
  tmdb_rating: number | null;
  rotten_tomatoes_score: number | null;
  poster_url: string | null;
  backdrop_url: string | null;
  genres: string[];
  explanation: FilmExplanation;
}

export type ConstraintRelaxation = Record<
  string,
  { original?: number; relaxed_to?: number; relaxed?: boolean }
>;

export interface RecommendationResponse {
  session_id: string;
  profile_id: string;
  profile_cache_hit: boolean;
  winner: FilmResult;
  runners_up: FilmResult[];
  constraint_relaxation: ConstraintRelaxation | null;
  created_at: string;
}

export interface ProfileSummary {
  narrative_profile: string;
  structured_profile: Record<string, unknown>;
}

export interface RecommendationDetailResponse extends RecommendationResponse {
  profile_summary?: ProfileSummary;
}

export type WatchStatusFilter = "watched" | "unwatched" | "archived";

export interface HistoryCard {
  session_id: string;
  winner_film_id: string | null;
  winner_title: string;
  winner_year: number | null;
  winner_poster_url: string | null;
  winner_watch_status: FilmStatus | null;
  /** Badge value for the history card. `runner_up_watched` is not a film status. */
  history_status_tag: string | null;
  preference_summary: string;
  created_at: string;
}

export type FilmSortField =
  | "title"
  | "year"
  | "created_at"
  | "enrichment_status"
  | "watched_at"
  | "runtime"
  | "rating";
export type SortDirection = "asc" | "desc";

export interface FilmsQueryParams {
  status?: FilmStatus;
  /** Comma-separated exact status set; serialized as CSV in the query string. */
  statuses?: FilmStatus[] | string;
  enrichment_status?: string;
  on_watchlist?: boolean;
  search?: string;
  /** Comma-separated genre names. Any-of, case-insensitive. */
  genres?: string | string[];
  /** Questionnaire runtime ceiling. Omitted or `any` does not filter. */
  runtime?: RuntimePreference;
  year?: number;
  year_from?: number;
  year_to?: number;
  created_from?: string;
  created_to?: string;
  sort?: FilmSortField;
  sort_dir?: SortDirection;
  /** When true, only films whose cached flatrate ids overlap saved services. */
  on_my_services?: boolean;
  limit?: number;
  offset?: number;
}

export interface StreamingServicesResponse {
  country_code: string;
  provider_ids: number[];
}

export interface StreamingCatalogItem {
  provider_id: number;
  provider_name: string;
  logo_url: string | null;
  display_priority: number;
}

export interface StreamingCatalogResponse {
  country_code: string;
  providers: StreamingCatalogItem[];
}

export interface ReviewRequiredQueryParams {
  limit?: number;
  offset?: number;
}

export interface WatchReviewRequiredFilm {
  film_id: string;
  title: string;
  year: number | null;
  letterboxd_uri: string;
  poster_url: string | null;
  pending_watch: FilmWatch;
  created_at: string;
}

export interface CompleteWatchReviewRequest {
  score: number;
  watched_at: string;
  notes?: string;
}

export interface CreateWatchRequest {
  score: number;
  watched_at?: string | null;
  notes?: string | null;
}

export interface UpdateWatchRequest {
  score?: number;
  watched_at?: string | null;
  notes?: string | null;
}

export interface PendingReviewCountResponse {
  metadata_count: number;
  watch_review_count: number;
  total: number;
}

export interface HistoryQueryParams {
  search?: string;
  date_from?: string;
  date_to?: string;
  watch_status?: WatchStatusFilter;
  limit?: number;
  offset?: number;
}

export interface DevProfileTrace {
  profile_id: string;
  profile_hash: string;
  structured_profile: Record<string, unknown>;
  narrative_profile: string | null;
  embedding_model: string | null;
  embedding_version: string | null;
  profile_cache_hit: boolean;
}

export interface DevRetrievalCandidate {
  film_id: string;
  title: string;
  retrieval_rank: number | null;
  similarity_score: number | null;
}

export interface DevRetrievalTrace {
  session_id: string;
  profile: DevProfileTrace;
  candidates: DevRetrievalCandidate[];
  retrieval_candidate_limit: number;
  candidates_returned: number;
}

export interface DevScoringCandidate {
  film_id: string;
  title: string;
  raw_score: number | null;
  final_score: number | null;
  llm_rank: number | null;
  score_breakdown: Record<string, number>;
}

export interface DevScoringDetail {
  session_id: string;
  scoring_version: string | null;
  weight_set: string | null;
  weights: Record<string, number>;
  candidates: DevScoringCandidate[];
}

export interface DevAIDetail {
  session_id: string;
  semantic_enrichment: {
    provider: string;
    model: string;
    semantic_version: string | null;
  };
  embedding: {
    provider: string;
    model: string;
    embedding_version: string | null;
  };
  ranking: {
    provider: string;
    model: string;
    prompt_version: string | null;
    tokens_input: number | null;
    tokens_output: number | null;
  };
}

export interface DevFilmMatch {
  film_id: string;
  tmdb_id: number | null;
  imdb_id: string | null;
  match_confidence: number | null;
  metadata_source: string | null;
  enrichment_status: string;
}

export interface DevSystemVersionEntry {
  artifact_type: string;
  artifact_name: string;
  version: string;
  active: boolean;
  created_at: string;
}

export interface DevSystemVersions {
  versions: DevSystemVersionEntry[];
}
