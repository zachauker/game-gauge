// Mock the database config module
jest.mock('../config/database', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    game: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    rating: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      upsert: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      groupBy: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    review: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    reviewHelpful: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    gameList: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    gameListItem: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    steamAppMapping: {
      findFirst: jest.fn(),
    },
    // ── Social ──────────────────────────────────
    userFollow: {
      create: jest.fn(),
      delete: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    activityEvent: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      deleteMany: jest.fn(),
    },
    notification: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
    },
    conversation: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    conversationParticipant: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      upsert: jest.fn(),
    },
    message: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    block: {
      create: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
    },
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    $disconnect: jest.fn(),
  },
}));

// Reset all mocks before each test
beforeEach(() => {
  jest.clearAllMocks();
});

// ──────────────────────────────────────────────
// Shared test fixtures
// ──────────────────────────────────────────────

/** A standard email/password user (no Steam linked) */
export const testUser = {
  id: 'test-user-id',
  email: 'test@example.com',
  username: 'testuser',
  password: 'hashedPassword123',
  firstName: 'Test',
  lastName: 'User',
  avatar: null,
  bio: null,
  role: 'user',
  steamId: null,
  steamUsername: null,
  steamAvatar: null,
  steamProfileUrl: null,
  twoFactorEnabled: false,
  twoFactorSecret: null,
  twoFactorBackupCodes: [] as string[],
  createdAt: new Date(),
  updatedAt: new Date(),
};

/** Same as testUser but with TOTP 2FA enabled */
export const testUserWith2FA = {
  ...testUser,
  id: 'test-user-2fa-id',
  email: 'twofactor@example.com',
  username: 'twofactoruser',
  twoFactorEnabled: true,
  twoFactorSecret: 'ENCODEDSECRETBASE32',
  twoFactorBackupCodes: ['hashedBackupCode1', 'hashedBackupCode2'],
};

/** An admin user */
export const testAdminUser = {
  ...testUser,
  id: 'test-admin-id',
  email: 'admin@example.com',
  username: 'adminuser',
  role: 'admin',
};

/** A user who signed up via Steam (no email/password) */
export const testSteamOnlyUser = {
  id: 'steam-only-user-id',
  email: null,
  username: 'steam_gamer',
  password: null,
  firstName: null,
  lastName: null,
  avatar: 'https://avatars.steamstatic.com/abc123_full.jpg',
  bio: null,
  role: 'user',
  steamId: '76561198000000001',
  steamUsername: 'SteamGamer',
  steamAvatar: 'https://avatars.steamstatic.com/abc123_full.jpg',
  steamProfileUrl: 'https://steamcommunity.com/profiles/76561198000000001',
  twoFactorEnabled: false,
  twoFactorSecret: null,
  twoFactorBackupCodes: [] as string[],
  createdAt: new Date(),
  updatedAt: new Date(),
};

/** A user who has both email/password AND Steam linked */
export const testLinkedUser = {
  id: 'linked-user-id',
  email: 'linked@example.com',
  username: 'linkeduser',
  password: 'hashedPassword456',
  firstName: 'Linked',
  lastName: 'User',
  avatar: 'https://example.com/custom-avatar.jpg',
  bio: 'I play games',
  role: 'user',
  steamId: '76561198000000002',
  steamUsername: 'LinkedGamer',
  steamAvatar: 'https://avatars.steamstatic.com/def456_full.jpg',
  steamProfileUrl: 'https://steamcommunity.com/profiles/76561198000000002',
  twoFactorEnabled: false,
  twoFactorSecret: null,
  twoFactorBackupCodes: [] as string[],
  createdAt: new Date(),
  updatedAt: new Date(),
};

/** A second plain user — used as a follow target */
export const testOtherUser = {
  id: 'other-user-id',
  email: 'other@example.com',
  username: 'otheruser',
  password: 'hashedPassword789',
  firstName: 'Other',
  lastName: 'User',
  avatar: 'https://example.com/other-avatar.jpg',
  bio: 'Another gamer',
  role: 'user',
  steamId: null,
  steamUsername: null,
  steamAvatar: null,
  steamProfileUrl: null,
  twoFactorEnabled: false,
  twoFactorSecret: null,
  twoFactorBackupCodes: [] as string[],
  createdAt: new Date(),
  updatedAt: new Date(),
};

/** Reusable Steam profile data (as returned by the passport strategy) */
export const testSteamProfile = {
  steamId: '76561198000000099',
  username: 'NewSteamUser',
  avatar: 'https://avatars.steamstatic.com/new_full.jpg',
  profileUrl: 'https://steamcommunity.com/profiles/76561198000000099',
};

export const testGame = {
  id: 'test-game-id',
  title: 'Test Game',
  slug: 'test-game',
  description: 'A test game',
  releaseDate: new Date('2023-01-01'),
  developer: 'Test Developer',
  publisher: 'Test Publisher',
  genres: ['Action', 'RPG'],
  platforms: ['PC', 'PS5'],
  coverImage: 'test-cover.jpg',
  igdbId: 12345,
  metacritic: 85,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export const testRating = {
  id: 'test-rating-id',
  score: 8,
  userId: testUser.id,
  gameId: testGame.id,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export const testReview = {
  id: 'test-review-id',
  content: 'This is a great game!',
  userId: testUser.id,
  gameId: testGame.id,
  ratingId: null,
  spoilers: false,
  helpfulCount: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
};

/** A standard custom list (pre-existing tests use this) */
export const testList = {
  id: 'test-list-id',
  name: 'My Favorites',
  description: 'Games I love',
  isPublic: true,
  isDefault: false,
  listType: 'custom',
  userId: testUser.id,
  createdAt: new Date(),
  updatedAt: new Date(),
};

/** The three auto-provisioned default lists for testUser */
export const testWishlist = {
  id: 'wishlist-list-id',
  name: 'Wishlist',
  description: null,
  isPublic: false,
  isDefault: true,
  listType: 'wishlist',
  userId: testUser.id,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export const testPlayingList = {
  id: 'playing-list-id',
  name: 'Currently Playing',
  description: null,
  isPublic: true,
  isDefault: true,
  listType: 'playing',
  userId: testUser.id,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export const testCompletedList = {
  id: 'completed-list-id',
  name: 'Completed',
  description: null,
  isPublic: true,
  isDefault: true,
  listType: 'completed',
  userId: testUser.id,
  createdAt: new Date(),
  updatedAt: new Date(),
};

/** A GameListItem on the Currently Playing list with no progress yet */
export const testListItem = {
  id: 'test-list-item-id',
  listId: testPlayingList.id,
  gameId: testGame.id,
  order: 0,
  notes: null,
  progressPct: null,
  progressNote: null,
  completedAt: null,
  completionType: null,
  steamAchievements: null,
  createdAt: new Date(),
};

// ── Social fixtures ────────────────────────────────────

/** A follow row: testUser follows testOtherUser */
export const testFollow = {
  id: 'test-follow-id',
  followerId: testUser.id,
  followingId: testOtherUser.id,
  createdAt: new Date(),
};

/** A REVIEWED_GAME activity event written by testUser */
export const testActivityEvent = {
  id: 'test-activity-id',
  userId: testUser.id,
  type: 'REVIEWED_GAME',
  gameId: testGame.id,
  targetId: testReview.id,
  meta: { score: 8, excerpt: 'This is a great game!' },
  createdAt: new Date(),
};

/** Minimal user shape returned by activity/follow includes */
export const testUserInclude = {
  id: testUser.id,
  username: testUser.username,
  avatar: testUser.avatar,
};

/** Minimal game shape returned by activity includes */
export const testGameInclude = {
  id: testGame.id,
  title: testGame.title,
  coverImage: testGame.coverImage,
  slug: testGame.slug,
};

// ─── Interaction fixtures ──────────────────────────────────────────────────────

export const testReaction = {
  id: 'test-reaction-id',
  userId: testUser.id,
  eventId: testActivityEvent.id,
  createdAt: new Date(),
};

export const testComment = {
  id: 'test-comment-id',
  userId: testUser.id,
  eventId: testActivityEvent.id,
  content: 'Great review!',
  createdAt: new Date(),
  updatedAt: new Date(),
};

export const testCommentWithUser = {
  ...testComment,
  user: testUserInclude,
};

export const testNotification = {
  id: 'test-notification-id',
  userId: testOtherUser.id,
  actorId: testUser.id,
  type: 'LIKED_EVENT',
  eventId: testActivityEvent.id,
  read: false,
  createdAt: new Date(),
};

// ── Messaging fixtures ─────────────────────────────────

/** A 1:1 conversation between testUser and testOtherUser */
export const testConversation = {
  id: 'test-conversation-id',
  isGroup: false,
  name: null,
  creatorId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastMessageAt: new Date(),
};

/** A group conversation created by testUser */
export const testGroupConversation = {
  id: 'test-group-conversation-id',
  isGroup: true,
  name: 'Test Group',
  creatorId: testUser.id,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastMessageAt: new Date(),
};

export const testConversationParticipant = {
  id: 'test-participant-id',
  conversationId: testConversation.id,
  userId: testUser.id,
  status: 'ACCEPTED',
  hiddenAt: null,
  leftAt: null,
  lastReadAt: new Date(),
};

export const testOtherConversationParticipant = {
  id: 'test-other-participant-id',
  conversationId: testConversation.id,
  userId: testOtherUser.id,
  status: 'ACCEPTED',
  hiddenAt: null,
  leftAt: null,
  lastReadAt: new Date(),
};

export const testMessage = {
  id: 'test-message-id',
  conversationId: testConversation.id,
  senderId: testUser.id,
  type: 'TEXT',
  content: 'Hello!',
  gameId: null,
  listId: null,
  reviewId: null,
  activityEventId: null,
  editedAt: null,
  deletedAt: null,
  createdAt: new Date(),
};

export const testBlock = {
  id: 'test-block-id',
  blockerId: testUser.id,
  blockedId: testOtherUser.id,
  createdAt: new Date(),
};
