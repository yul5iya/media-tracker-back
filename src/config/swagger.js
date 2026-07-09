import swaggerUi from "swagger-ui-express";

const mediaItemSchema = {
  type: "object",
  properties: {
    id: { type: "integer", example: 1 },
    userId: { type: "integer", example: 2, readOnly: true },
    title: { type: "string", example: "The Martian" },
    description: { type: "string", nullable: true },
    type: { type: "string", enum: ["MOVIE", "SERIES", "BOOK"] },
    releaseYear: { type: "integer", nullable: true, example: 2015 },
    coverUrl: { type: "string", nullable: true, format: "uri" },
    durationMinutes: { type: "integer", nullable: true },
    seasonsCount: { type: "integer", nullable: true },
    episodesCount: { type: "integer", nullable: true },
    author: { type: "string", nullable: true },
    pagesCount: { type: "integer", nullable: true },
    status: { type: "string", enum: ["PLANNED", "IN_PROGRESS", "COMPLETED", "DROPPED"] },
    rating: { type: "integer", nullable: true, minimum: 1, maximum: 10 },
    note: { type: "string", nullable: true },
    progressPercent: { type: "integer", minimum: 0, maximum: 100 },
    currentSeason: { type: "integer", nullable: true },
    currentEpisode: { type: "integer", nullable: true },
    currentPage: { type: "integer", nullable: true },
    startedAt: { type: "string", nullable: true, format: "date-time" },
    completedAt: { type: "string", nullable: true, format: "date-time" },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
    genres: { type: "array", items: { $ref: "#/components/schemas/Genre" } },
  },
};

const mediaWriteSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "type"],
  properties: {
    title: { type: "string", maxLength: 255 },
    description: { type: "string", nullable: true, maxLength: 2000 },
    type: { type: "string", enum: ["MOVIE", "SERIES", "BOOK"] },
    releaseYear: { type: "integer", nullable: true, minimum: 1888 },
    coverUrl: { type: "string", nullable: true, format: "uri" },
    genreIds: { type: "array", uniqueItems: true, items: { type: "integer", minimum: 1 } },
    durationMinutes: { type: "integer", minimum: 1 },
    seasonsCount: { type: "integer", minimum: 1 },
    episodesCount: { type: "integer", minimum: 1 },
    author: { type: "string", maxLength: 255 },
    pagesCount: { type: "integer", minimum: 1 },
    status: { type: "string", enum: ["PLANNED", "IN_PROGRESS", "COMPLETED", "DROPPED"], default: "PLANNED" },
    rating: { type: "integer", nullable: true, minimum: 1, maximum: 10 },
    note: { type: "string", nullable: true, maxLength: 1000 },
    progressPercent: { type: "integer", minimum: 0, maximum: 100 },
    currentSeason: { type: "integer", nullable: true, minimum: 1 },
    currentEpisode: { type: "integer", nullable: true, minimum: 1 },
    currentPage: { type: "integer", nullable: true, minimum: 0 },
    startedAt: { type: "string", nullable: true, format: "date-time" },
    completedAt: { type: "string", nullable: true, format: "date-time" },
  },
  description:
    "userId is ignored and must not be sent. MOVIE requires durationMinutes. SERIES requires seasonsCount and episodesCount. BOOK requires author and pagesCount.",
};

const { required: _mediaWriteRequired, ...partialMediaWriteSchema } = mediaWriteSchema;

const authResponses = {
  Unauthorized: {
    description: "Missing, malformed, expired, or invalid Bearer JWT.",
    content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
  },
  Forbidden: {
    description: "Authenticated user does not have enough permissions.",
    content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
  },
};

export const swaggerSpec = {
  openapi: "3.0.0",
  info: {
    title: "MediaTracker API",
    version: "2.0.0",
    description:
      "REST API for personal media libraries. Media items are private user-owned records; there is no shared public catalog.",
  },
  servers: [{ url: "http://localhost:3000" }],
  tags: [
    { name: "Health" },
    { name: "Auth" },
    { name: "Media", description: "Authenticated personal media library" },
    { name: "Genres" },
    { name: "Admin", description: "User, role, genre and aggregate statistics administration" },
  ],
  paths: {
    "/api/health": {
      get: {
        tags: ["Health"],
        summary: "Check API health",
        responses: {
          200: {
            description: "API is running.",
            content: { "application/json": { schema: { type: "object", properties: { status: { type: "string" }, message: { type: "string" } } } } },
          },
        },
      },
    },
    "/api/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register a user",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/RegisterRequest" } } } },
        responses: {
          201: { description: "Registered.", content: { "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } } } },
          400: { $ref: "#/components/responses/ValidationFailed" },
          409: { description: "Email is already in use.", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/LoginRequest" } } } },
        responses: {
          200: { description: "Authenticated.", content: { "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } } } },
          400: { $ref: "#/components/responses/ValidationFailed" },
          401: { $ref: "#/components/responses/Unauthorized" },
          403: { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get current user",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Current user.", content: { "application/json": { schema: { type: "object", properties: { user: { $ref: "#/components/schemas/AuthUser" } } } } } },
          401: { $ref: "#/components/responses/Unauthorized" },
          403: { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/media": {
      get: {
        tags: ["Media"],
        summary: "List current user's media items",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "type", in: "query", schema: { type: "string", enum: ["MOVIE", "SERIES", "BOOK"] } },
          { name: "status", in: "query", schema: { type: "string", enum: ["PLANNED", "IN_PROGRESS", "COMPLETED", "DROPPED"] } },
          { name: "genre", in: "query", schema: { type: "string" } },
          { name: "releaseYear", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "page", in: "query", schema: { type: "integer", default: 1, minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 12, minimum: 1, maximum: 100 } },
          { name: "sortBy", in: "query", schema: { type: "string", default: "createdAt", enum: ["createdAt", "updatedAt", "status", "rating", "progressPercent", "startedAt", "completedAt", "title", "releaseYear", "type"] } },
          { name: "sortOrder", in: "query", schema: { type: "string", default: "desc", enum: ["asc", "desc"] } },
        ],
        responses: {
          200: { description: "Personal media list.", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaListResponse" } } } },
          400: { $ref: "#/components/responses/ValidationFailed" },
          401: { $ref: "#/components/responses/Unauthorized" },
        },
      },
      post: {
        tags: ["Media"],
        summary: "Create a personal media item",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateMediaRequest" },
              examples: {
                movie: { value: { title: "The Martian", type: "MOVIE", durationMinutes: 144, status: "COMPLETED", rating: 9, genreIds: [1, 2] } },
                series: { value: { title: "Stranger Things", type: "SERIES", seasonsCount: 4, episodesCount: 34, status: "IN_PROGRESS", currentSeason: 2, currentEpisode: 6 } },
                book: { value: { title: "Project Hail Mary", type: "BOOK", author: "Andy Weir", pagesCount: 496, currentPage: 210, status: "IN_PROGRESS" } },
              },
            },
          },
        },
        responses: {
          201: { description: "Created.", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaItem" } } } },
          400: { $ref: "#/components/responses/ValidationFailed" },
          401: { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/media/statistics": {
      get: {
        tags: ["Media"],
        summary: "Get current user's media statistics",
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "User statistics.", content: { "application/json": { schema: { $ref: "#/components/schemas/UserMediaStatistics" } } } },
          401: { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/media/{id}": {
      get: {
        tags: ["Media"],
        summary: "Get one personal media item",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          200: { description: "Found.", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaItem" } } } },
          401: { $ref: "#/components/responses/Unauthorized" },
          404: { $ref: "#/components/responses/NotFound" },
        },
      },
      patch: {
        tags: ["Media"],
        summary: "Partially update one personal media item",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateMediaRequest" } } } },
        responses: {
          200: { description: "Updated.", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaItem" } } } },
          400: { $ref: "#/components/responses/ValidationFailed" },
          401: { $ref: "#/components/responses/Unauthorized" },
          404: { $ref: "#/components/responses/NotFound" },
        },
      },
      delete: {
        tags: ["Media"],
        summary: "Delete one personal media item",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          204: { description: "Deleted." },
          401: { $ref: "#/components/responses/Unauthorized" },
          404: { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/genres": {
      get: {
        tags: ["Genres"],
        summary: "List shared genre dictionary",
        responses: {
          200: { description: "Genres.", content: { "application/json": { schema: { type: "object", properties: { items: { type: "array", items: { $ref: "#/components/schemas/Genre" } } } } } } },
        },
      },
    },
    "/api/admin/check": {
      get: { tags: ["Admin"], summary: "Check admin access", security: [{ bearerAuth: [] }], responses: { 200: { description: "OK." }, 401: { $ref: "#/components/responses/Unauthorized" }, 403: { $ref: "#/components/responses/Forbidden" } } },
    },
    "/api/admin/statistics": {
      get: { tags: ["Admin"], summary: "Get aggregate administrative statistics", security: [{ bearerAuth: [] }], responses: { 200: { description: "Aggregates only.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminStatistics" } } } }, 401: { $ref: "#/components/responses/Unauthorized" }, 403: { $ref: "#/components/responses/Forbidden" } } },
    },
    "/api/admin/users": {
      get: {
        tags: ["Admin"],
        summary: "List users",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "role", in: "query", schema: { type: "string", enum: ["USER", "ADMIN"] } },
          { name: "status", in: "query", schema: { type: "string", enum: ["ACTIVE", "BLOCKED"] } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["id", "name", "email", "role", "status", "createdAt", "updatedAt"], default: "createdAt" } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
        ],
        responses: {
          200: { description: "Users.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminUserListResponse" } } } },
          401: { $ref: "#/components/responses/Unauthorized" },
          403: { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/admin/users/{id}": {
      get: {
        tags: ["Admin"],
        summary: "Get user aggregate details",
        description: "Returns user account data and aggregate media counters only; no personal titles, descriptions or notes.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          200: { description: "User details.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminUserDetails" } } } },
          401: { $ref: "#/components/responses/Unauthorized" },
          403: { $ref: "#/components/responses/Forbidden" },
          404: { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/admin/users/{id}/status": {
      patch: {
        tags: ["Admin"],
        summary: "Update user status",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateUserStatusRequest" } } } },
        responses: { 200: { description: "Updated.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminUser" } } } }, 400: { $ref: "#/components/responses/ValidationFailed" }, 401: { $ref: "#/components/responses/Unauthorized" }, 403: { $ref: "#/components/responses/Forbidden" }, 404: { $ref: "#/components/responses/NotFound" } },
      },
    },
    "/api/admin/users/{id}/role": {
      patch: {
        tags: ["Admin"],
        summary: "Update user role",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateUserRoleRequest" } } } },
        responses: { 200: { description: "Updated.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminUser" } } } }, 400: { $ref: "#/components/responses/ValidationFailed" }, 401: { $ref: "#/components/responses/Unauthorized" }, 403: { $ref: "#/components/responses/Forbidden" }, 404: { $ref: "#/components/responses/NotFound" } },
      },
    },
    "/api/admin/genres": {
      get: { tags: ["Admin"], summary: "List genres", security: [{ bearerAuth: [] }], responses: { 200: { description: "Genres.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminGenreListResponse" } } } }, 401: { $ref: "#/components/responses/Unauthorized" }, 403: { $ref: "#/components/responses/Forbidden" } } },
      post: { tags: ["Admin"], summary: "Create genre", security: [{ bearerAuth: [] }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateGenreRequest" } } } }, responses: { 201: { description: "Created.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminGenre" } } } }, 400: { $ref: "#/components/responses/ValidationFailed" }, 401: { $ref: "#/components/responses/Unauthorized" }, 403: { $ref: "#/components/responses/Forbidden" }, 409: { description: "Duplicate genre.", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } } },
    },
    "/api/admin/genres/{id}": {
      patch: { tags: ["Admin"], summary: "Update genre", security: [{ bearerAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateGenreRequest" } } } }, responses: { 200: { description: "Updated.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminGenre" } } } }, 400: { $ref: "#/components/responses/ValidationFailed" }, 401: { $ref: "#/components/responses/Unauthorized" }, 403: { $ref: "#/components/responses/Forbidden" }, 404: { $ref: "#/components/responses/NotFound" }, 409: { description: "Duplicate genre.", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } } },
      delete: { tags: ["Admin"], summary: "Delete unused genre", description: "Deleting a genre linked to any personal media item is forbidden.", security: [{ bearerAuth: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }], responses: { 204: { description: "Deleted." }, 401: { $ref: "#/components/responses/Unauthorized" }, 403: { $ref: "#/components/responses/Forbidden" }, 404: { $ref: "#/components/responses/NotFound" }, 409: { description: "Genre is in use.", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } } } },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    responses: {
      ...authResponses,
      ValidationFailed: { description: "Validation failed.", content: { "application/json": { schema: { $ref: "#/components/schemas/ValidationError" } } } },
      NotFound: { description: "Resource not found or not owned by the current user.", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
    },
    schemas: {
      Genre: { type: "object", properties: { id: { type: "integer" }, name: { type: "string" } } },
      MediaItem: mediaItemSchema,
      CreateMediaRequest: mediaWriteSchema,
      UpdateMediaRequest: { ...partialMediaWriteSchema, minProperties: 1 },
      MediaListResponse: {
        type: "object",
        properties: {
          items: { type: "array", items: { $ref: "#/components/schemas/MediaItem" } },
          pagination: { $ref: "#/components/schemas/Pagination" },
        },
      },
      UserMediaStatistics: {
        type: "object",
        properties: {
          total: { type: "integer" },
          byStatus: { type: "object", properties: { planned: { type: "integer" }, inProgress: { type: "integer" }, completed: { type: "integer" }, dropped: { type: "integer" } } },
          byType: { type: "object", properties: { movies: { type: "integer" }, series: { type: "integer" }, books: { type: "integer" } } },
          averageRating: { type: "number", nullable: true },
          completionRate: { type: "number" },
        },
      },
      Pagination: { type: "object", properties: { page: { type: "integer" }, limit: { type: "integer" }, totalItems: { type: "integer" }, totalPages: { type: "integer" } } },
      AuthUser: { type: "object", properties: { id: { type: "integer" }, name: { type: "string" }, email: { type: "string", format: "email" }, role: { type: "string", enum: ["USER", "ADMIN"] }, status: { type: "string", enum: ["ACTIVE", "BLOCKED"] }, createdAt: { type: "string", format: "date-time" }, updatedAt: { type: "string", format: "date-time" } } },
      RegisterRequest: { type: "object", required: ["name", "email", "password"], additionalProperties: false, properties: { name: { type: "string" }, email: { type: "string", format: "email" }, password: { type: "string", minLength: 8 } } },
      LoginRequest: { type: "object", required: ["email", "password"], additionalProperties: false, properties: { email: { type: "string", format: "email" }, password: { type: "string" } } },
      AuthResponse: { type: "object", properties: { user: { $ref: "#/components/schemas/AuthUser" }, token: { type: "string" } } },
      ErrorResponse: { type: "object", properties: { message: { type: "string" } } },
      ValidationError: { type: "object", properties: { message: { type: "string" }, errors: { type: "array", items: { type: "object", properties: { field: { type: "string" }, message: { type: "string" } } } } } },
      AdminUser: { type: "object", properties: { id: { type: "integer" }, name: { type: "string" }, email: { type: "string", format: "email" }, role: { type: "string" }, status: { type: "string" }, createdAt: { type: "string", format: "date-time" }, updatedAt: { type: "string", format: "date-time" }, mediaItemsCount: { type: "integer" } } },
      AdminUserDetails: { allOf: [{ $ref: "#/components/schemas/AdminUser" }, { type: "object", properties: { mediaByStatus: { type: "object" }, mediaByType: { type: "object" } } }] },
      AdminUserListResponse: { type: "object", properties: { items: { type: "array", items: { $ref: "#/components/schemas/AdminUser" } }, pagination: { $ref: "#/components/schemas/Pagination" } } },
      UpdateUserStatusRequest: { type: "object", required: ["status"], additionalProperties: false, properties: { status: { type: "string", enum: ["ACTIVE", "BLOCKED"] } } },
      UpdateUserRoleRequest: { type: "object", required: ["role"], additionalProperties: false, properties: { role: { type: "string", enum: ["USER", "ADMIN"] } } },
      AdminGenre: { type: "object", properties: { id: { type: "integer" }, name: { type: "string" }, mediaItemsCount: { type: "integer" } } },
      AdminGenreListResponse: { type: "object", properties: { items: { type: "array", items: { $ref: "#/components/schemas/AdminGenre" } }, pagination: { $ref: "#/components/schemas/Pagination" } } },
      CreateGenreRequest: { type: "object", required: ["name"], additionalProperties: false, properties: { name: { type: "string" } } },
      UpdateGenreRequest: { type: "object", required: ["name"], additionalProperties: false, properties: { name: { type: "string" } } },
      AdminStatistics: {
        type: "object",
        properties: {
          users: { type: "object" },
          media: { type: "object" },
          popularTypes: { type: "array", items: { type: "object", properties: { type: { type: "string" }, count: { type: "integer" } } } },
          popularGenres: { type: "array", items: { type: "object", properties: { id: { type: "integer" }, name: { type: "string" }, mediaItemsCount: { type: "integer" } } } },
          registrationsByMonth: { type: "array", items: { type: "object", properties: { month: { type: "string" }, count: { type: "integer" } } } },
        },
      },
    },
  },
};

const swaggerUiOptions = {
  swaggerOptions: {
    persistAuthorization: true,
  },
};

export const setupSwagger = (app) => {
  app.get("/api-docs.json", (_req, res) => {
    res.json(swaggerSpec);
  });

  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, swaggerUiOptions));
};
