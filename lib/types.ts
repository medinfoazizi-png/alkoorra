export type Locale = 'ar' | 'fr' | 'en';

export type LocalizedString = {
  ar: string;
  fr: string;
  en: string;
};

export type MatchStatus = 'LIVE' | 'FINISHED' | 'POSTPONED' | 'UPCOMING';
export type DataSource = 'api-football' | 'cache' | 'unavailable';

export type CompetitionSlug =
  | 'botola-pro'
  | 'premier-league'
  | 'la-liga'
  | 'serie-a'
  | 'bundesliga'
  | 'ligue-1'
  | 'champions-league'
  | 'caf-champions-league'
  | 'caf-confederation-cup'
  | 'world-cup'
  | 'afcon';

export interface LeagueInfo {
  id: number;
  slug: CompetitionSlug;
  name: LocalizedString;
  country: LocalizedString;
  season: number | null;
  availableSeasons?: number[];
  accentColor: string;
  priority: number;
  footballDataCode?: string;
}

export interface TeamSummary {
  id: string;
  name: LocalizedString;
  shortName: string;
  logo?: string;
  primaryColor: string;
  secondaryColor: string;
  country: LocalizedString;
  founded?: number;
  stadium?: LocalizedString;
  coach?: string;
  leagueSlug: CompetitionSlug;
  recentForm?: ('W' | 'D' | 'L')[];
}

export interface MatchEvent {
  id: string;
  minute: number;
  extraMinute?: number;
  teamSide: 'home' | 'away';
  type: 'goal' | 'yellow' | 'red' | 'sub' | 'var';
  playerName: string;
  playerId?: string;
  assistName?: string;
  detail?: LocalizedString;
}

export interface LineupPlayer {
  id: string;
  number: number;
  name: string;
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
}

export interface MatchStat {
  key: string;
  label: LocalizedString;
  home: string | number;
  away: string | number;
  homePercent?: number;
  awayPercent?: number;
}

export interface HeadToHeadItem {
  id: string;
  date: string;
  competition: LocalizedString;
  homeTeamName: LocalizedString;
  awayTeamName: LocalizedString;
  homeScore: number;
  awayScore: number;
}

export interface Match {
  id: string;
  leagueSlug: CompetitionSlug;
  leagueId: number;
  date: string; // YYYY-MM-DD
  kickoffIso: string;
  kickoffTime: string; // HH:mm
  status: MatchStatus;
  statusCode?: string;
  season?: number;
  minute?: number | null;
  venue?: LocalizedString;
  referee?: string;
  round?: LocalizedString;
  tvChannels?: string[];
  commentator?: LocalizedString;
  homeTeam: TeamSummary;
  awayTeam: TeamSummary;
  homeScore: number | null;
  awayScore: number | null;
  halftimeScore?: { home: number; away: number } | null;
  events?: MatchEvent[];
  stats?: MatchStat[];
  headToHead?: HeadToHeadItem[];
  report?: LocalizedString;
  lineups?: {
    homeFormation: string;
    awayFormation: string;
    homeStarters: LineupPlayer[];
    awayStarters: LineupPlayer[];
    homeSubstitutes: LineupPlayer[];
    awaySubstitutes: LineupPlayer[];
  };
}

export interface StandingsRow {
  rank: number;
  team: TeamSummary;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
  zone?: 'champions' | 'continental' | 'relegation';
}

export interface TopScorer {
  rank: number;
  playerId: string;
  playerName: string;
  nationality: LocalizedString;
  team: TeamSummary;
  goals: number;
  assists: number;
  appearances: number;
}

export interface PlayerProfile {
  id: string;
  name: LocalizedString;
  number: number;
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
  age: number;
  nationality: LocalizedString;
  heightCm: number;
  preferredFoot: LocalizedString;
  teamId: string;
  stats: {
    appearances: number;
    goals: number;
    assists: number;
    yellowCards: number;
    minutesPlayed: number;
  };
  bio: LocalizedString;
}

export interface Article {
  slug: string;
  title: LocalizedString;
  excerpt: LocalizedString;
  content: LocalizedString;
  category: 'botola' | 'europe' | 'africa' | 'tactics';
  categoryLabel: LocalizedString;
  author: string;
  publishedAt: string; // YYYY-MM-DD
  readMinutes: number;
  image: string;
  featured?: boolean;
}

export interface SearchResults {
  leagues: LeagueInfo[];
  teams: TeamSummary[];
  players: PlayerProfile[];
  articles: Article[];
}

export interface ApiErrorRecord {
  endpoint: string;
  leagueId?: number | null;
  season?: number | null;
  timestamp: string;
  httpStatus: number | null;
  errors: string[];
  results: number | null;
  message: string;
}

export interface SectionStatus {
  ok: boolean;
  unavailable: boolean;
  source: DataSource;
  error?: string;
  updatedAt: string;
}

export interface DataFeedMeta {
  source: DataSource;
  delayed: boolean;
  unavailable?: boolean;
  error?: string;
  remainingQuota?: number | null;
  updatedAt: string;
}

