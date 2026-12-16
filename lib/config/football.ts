export const FOOTBALL_CONFIG = {
  API_BASE_URL: 'https://v3.football.api-sports.io',
  TIMEZONE: 'Africa/Casablanca',

  CACHE_TTL: {
    /** Fixtures by date cache duration (default: 30 minutes) */
    FIXTURES_BY_DATE_MS: 30 * 60 * 1000,
    /** Live matches cache & polling interval (default: 5 minutes) */
    LIVE_MS: 5 * 60 * 1000,
    /** League standings & top scorers cache duration (default: 6 hours) */
    STANDINGS_MS: 6 * 60 * 60 * 1000,
    /** Current league season cache duration (default: 24 hours) */
    SEASON_MS: 24 * 60 * 60 * 1000,
  },

  RATE_LIMIT: {
    /** Pause live polling when x-ratelimit-requests-remaining falls below this threshold */
    MIN_REMAINING_FOR_LIVE_POLL: 10,
  },

  LIVE_WINDOW: {
    /** Minutes before scheduled kickoff to consider a match entering the live window */
    PRE_MATCH_MINUTES: 15,
    /** Minutes after scheduled kickoff to keep checking live status (covers 90m + HT + ET/pens) */
    POST_KICKOFF_MINUTES: 150,
  },
} as const;
