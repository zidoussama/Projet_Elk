const { z } = require("zod");
const {
    OpenAPIRegistry,
    OpenApiGeneratorV3,
    extendZodWithOpenApi
} = require("@asteasolutions/zod-to-openapi");

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

const fileType = z.enum(["csv", "json", "txt"]);
const fileStatus = z.enum(["validated", "ingesting", "indexed", "failed"]);
const ingestionType = z.enum(["api", "logstash"]);

const fileSchema = registry.register(
    "File",
    z.object({
        id: z.string().openapi({ example: "64f000000000000000000001" }),
        filename: z.string().openapi({ example: "logs.txt" }),
        type: fileType.openapi({ example: "txt" }),
        size: z.number().openapi({ example: 84 }),
        status: fileStatus.openapi({ example: "indexed" }),
        indexedCount: z.number().openapi({ example: 2 }),
        logCount: z.number().openapi({ example: 2 }),
        uploadId: z.string().openapi({ example: "u_64f000000000000000000001" }),
        sourceFormat: z.enum(["csv", "json", "txt"]).openapi({ example: "csv" }),
        ingestionType: ingestionType.openapi({ example: "api" }),
        indexingError: z.string().nullable().openapi({ example: null }),
        uploadDate: z.string().datetime().openapi({
            example: "2026-11-18T12:00:00.000Z"
        })
    })
);

const uploadResponse = registry.register(
    "UploadResponse",
    z.object({
        message: z.string().openapi({
            example: "File uploaded and indexed successfully"
        }),
        file: fileSchema
    })
);

const errorResponse = registry.register(
    "ErrorResponse",
    z.object({
        error: z.string().openapi({
            example: "File not found"
        })
    })
);

const logSearchResponse = {
    type: "object",
    required: ["page", "size", "total", "results", "services"],
    properties: {
        page: { type: "integer", example: 1 },
        size: { type: "integer", example: 20 },
        total: { type: "integer", example: 120 },
        results: { type: "array", items: { type: "object" } },
        services: {
            type: "array",
            items: { type: "string" },
            description: "Service names available for filtering"
        }
    }
};

const searchCriteria = z.object({
    text: z.string().max(500).optional(),
    level: z.string().optional(),
    service: z.string().optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional()
});

const healthResponse = registry.register(
    "HealthResponse",
    z.object({
        status: z.enum(["OK", "DEGRADED"]),
        timestamp: z.string().datetime(),
        services: z.object({
            mongodb: z.enum(["UP", "DOWN"]),
            redis: z.enum(["UP", "DOWN"]),
            elasticsearch: z.enum(["UP", "DOWN"])
        })
    })
);

registry.registerPath({
    method: "get",
    path: "/health",
    tags: ["Health"],
    summary: "Check the health of MongoDB, Redis, and Elasticsearch",
    responses: {
        200: {
            description: "All services are healthy",
            content: {
                "application/json": {
                    schema: healthResponse
                }
            }
        },
        503: {
            description: "One or more services are unavailable",
            content: {
                "application/json": {
                    schema: healthResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "post",
    path: "/api/logs/preview",
    tags: ["Upload"],
    summary: "Validate a log file and return an up-to-10-line preview",
    request: {
        body: {
            required: true,
            content: {
                "multipart/form-data": {
                    schema: {
                        type: "object",
                        required: ["file"],
                        properties: {
                            file: {
                                type: "string",
                                format: "binary",
                                description: "CSV, JSON, or TXT file"
                            }
                        }
                    }
                }
            }
        }
    },
    responses: {
        200: {
            description: "Validation result and file preview",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["filename", "type", "size", "lineCount", "preview", "validation"],
                        properties: {
                            filename: { type: "string" },
                            type: fileType,
                            size: { type: "integer" },
                            lineCount: { type: "integer" },
                            preview: { type: "array", items: { type: "string" } },
                            validation: {
                                type: "object",
                                required: ["valid", "message"],
                                properties: {
                                    valid: { type: "boolean" },
                                    message: { type: "string" }
                                }
                            }
                        }
                    }
                }
            }
        },
        400: {
            description: "Invalid or unsupported file",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "post",
    path: "/api/logs/upload",
    tags: ["Upload"],
    summary: "Upload and ingest a log file",
    request: {
        body: {
            required: true,
            content: {
                "multipart/form-data": {
                    schema: {
                        type: "object",
                        required: ["file"],
                        properties: {
                            file: {
                                type: "string",
                                format: "binary",
                                description: "CSV, JSON, or TXT file"
                            }
                        }
                    }
                }
            }
        }
    },
    responses: {
        201: {
            description: "File uploaded",
            content: {
                "application/json": {
                    schema: uploadResponse
                }
            }
        },
        400: {
            description: "Invalid or unsupported file",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/logs/search",
    tags: ["Search"],
    summary: "Search logs with text, level, service, date range, sorting and pagination",
    request: {
        query: z.object({
            text: z.string().optional(),
            level: z.string().optional(),
            service: z.string().optional(),
            from: z.string().datetime().optional(),
            to: z.string().datetime().optional(),
            page: z.coerce.number().int().positive().optional(),
            sort: z.enum(["asc", "desc"]).optional()
        })
    },
    responses: {
        200: {
            description: "Paginated matching logs",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["page", "size", "total", "results", "services"],
                        properties: {
                            page: { type: "integer", example: 1 },
                            size: { type: "integer", example: 50 },
                            total: { type: "integer", example: 120 },
                            results: { type: "array", items: { type: "object" } },
                            services: {
                                type: "array",
                                items: { type: "string" },
                                description: "Service names available for filtering"
                            }
                        }
                    }
                }
            }
        },
        500: {
            description: "Search failed",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/logs/search-history",
    tags: ["History"],
    summary: "List recent searches for the authenticated user",
    request: {
        query: z.object({
            page: z.coerce.number().int().min(1).optional()
        })
    },
    responses: {
        200: {
            description: "Recent search history",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["items", "page", "limit", "total", "totalPages"],
                        properties: {
                            items: {
                                type: "array",
                                items: {
                                    type: "object",
                                    required: ["_id", "query", "totalResults", "lastSearchedAt"],
                                    properties: {
                                        _id: { type: "string" },
                                        query: {
                                            type: "object",
                                            properties: {
                                                text: { type: "string" },
                                                level: { type: "string" },
                                                service: { type: "string" },
                                                from: { type: "string", format: "date-time" },
                                                to: { type: "string", format: "date-time" }
                                            }
                                        },
                                        totalResults: { type: "integer" },
                                        lastSearchedAt: { type: "string", format: "date-time" },
                                        createdAt: { type: "string", format: "date-time" },
                                        updatedAt: { type: "string", format: "date-time" }
                                    }
                                }
                            },
                            page: { type: "integer" },
                            limit: { type: "integer", description: "Fixed page size of 5 entries" },
                            total: { type: "integer" },
                            totalPages: { type: "integer" }
                        }
                    }
                }
            }
        },
        400: {
            description: "Invalid history page",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "post",
    path: "/api/logs/search-history",
    tags: ["History"],
    summary: "Save a completed search to the authenticated user's history",
    request: {
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: z.object({
                        query: searchCriteria,
                        totalResults: z.number().int().nonnegative()
                    })
                }
            }
        }
    },
    responses: {
        200: {
            description: "Search history entry created or updated",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["item"],
                        properties: {
                            item: { type: "object" }
                        }
                    }
                }
            }
        },
        400: {
            description: "Invalid search history entry",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "delete",
    path: "/api/logs/search-history",
    tags: ["History"],
    summary: "Clear search history for the authenticated user",
    responses: {
        200: {
            description: "The user's search history was cleared",
            content: {
                "application/json": {
                    schema: z.object({ deletedCount: z.number().int() })
                }
            }
        }
    }
});

registry.registerPath({
    method: "post",
    path: "/api/logs/search-history/{id}/run",
    tags: ["History"],
    summary: "Rerun an owned saved search and refresh its history entry",
    request: {
        params: z.object({
            id: z.string().regex(/^[a-f\d]{24}$/i)
        })
    },
    responses: {
        200: {
            description: "Paginated matching logs",
            content: {
                "application/json": {
                    schema: logSearchResponse
                }
            }
        },
        404: {
            description: "Search history entry not found for the authenticated user",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/logs/search/export",
    tags: ["Search"],
    summary: "Export matching logs as CSV",
    request: {
        query: z.object({
            text: z.string().optional(),
            level: z.string().optional(),
            service: z.string().optional(),
            from: z.string().datetime().optional(),
            to: z.string().datetime().optional(),
            sort: z.enum(["asc", "desc"]).optional()
        })
    },
    responses: {
        200: {
            description: "CSV file",
            content: {
                "text/csv": {
                    schema: { type: "string", format: "binary" }
                }
            }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/dashboard/stats",
    tags: ["Dashboard"],
    summary: "Get dashboard log and file statistics",
    request: {
        query: z.object({
            interval: z.enum(["hour", "month", "year"]).optional().openapi({
                description: "Log evolution bucket size. Defaults to hour."
            })
        })
    },
    responses: {
        200: {
            description: "Aggregated dashboard statistics",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: [
                            "totalLogs",
                            "logsToday",
                            "errorLogs",
                            "criticalLogs",
                            "errorCriticalLogs",
                            "importedFiles",
                            "hourlyEvolution",
                            "levelDistribution"
                        ],
                        properties: {
                            totalLogs: { type: "integer" },
                            logsToday: { type: "integer" },
                            errorLogs: { type: "integer" },
                            criticalLogs: { type: "integer" },
                            errorCriticalLogs: { type: "integer" },
                            importedFiles: { type: "integer" },
                            hourlyEvolution: {
                                description: "Log counts grouped by the requested interval; the hour field is the UTC bucket start.",
                                type: "array",
                                items: {
                                    type: "object",
                                    properties: {
                                        hour: { type: "string", format: "date-time" },
                                        count: { type: "integer" }
                                    }
                                }
                            },
                            levelDistribution: {
                                type: "array",
                                items: {
                                    type: "object",
                                    properties: {
                                        level: { type: "string" },
                                        count: { type: "integer" }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        },
        500: {
            description: "Dashboard aggregation failed",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/logs",
    tags: ["Files"],
    summary: "List uploaded files with server-side filtering and pagination",
    request: {
        query: z.object({
            page: z.coerce.number().int().positive().optional(),
            limit: z.coerce.number().int().positive().max(100).optional(),
            search: z.string().max(100).optional(),
            status: z.enum(["all", "indexed", "ingesting", "validated", "failed"]).optional(),
            from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
            to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
            sortBy: z.enum(["filename", "uploadDate", "size", "status", "logCount"]).optional(),
            sortOrder: z.enum(["asc", "desc"]).optional()
        })
    },
    responses: {
        200: {
            description: "Paginated stored file metadata",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: [
                            "count",
                            "total",
                            "totalIndexedLogs",
                            "page",
                            "limit",
                            "pages",
                            "files"
                        ],
                        properties: {
                            count: { type: "integer", description: "Total files matching the filters", example: 1284 },
                            total: { type: "integer", description: "Total files matching the filters", example: 1284 },
                            totalIndexedLogs: { type: "integer", description: "Indexed logs belonging to files matching the filters", example: 8400000 },
                            page: { type: "integer", example: 1 },
                            limit: { type: "integer", example: 25 },
                            pages: { type: "integer", example: 52 },
                            files: {
                                type: "array",
                                items: fileSchema
                            }
                        }
                    }
                }
            }
        },
        400: {
            description: "Invalid file-list query parameters",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/logs/{id}/preview",
    tags: ["Files"],
    summary: "Preview the ten newest indexed log records in an uploaded file",
    request: {
        params: z.object({
            id: z.string().regex(/^[a-f\d]{24}$/i)
        })
    },
    responses: {
        200: {
            description: "File metadata and up to ten matching indexed log records",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["file", "total", "preview"],
                        properties: {
                            file: {
                                type: "object",
                                properties: {
                                    id: { type: "string" },
                                    filename: { type: "string" },
                                    type: fileType,
                                    size: { type: "integer" },
                                    status: fileStatus,
                                    uploadDate: { type: "string", format: "date-time" }
                                }
                            },
                            total: {
                                type: "integer",
                                description: "Total number of indexed records for this file"
                            },
                            preview: {
                                type: "array",
                                maxItems: 10,
                                items: {
                                    type: "object",
                                    properties: {
                                        id: { type: "string" },
                                        timestamp: { type: "string", format: "date-time", nullable: true },
                                        level: { type: "string", nullable: true },
                                        service: { type: "string", nullable: true },
                                        message: { type: "string", nullable: true },
                                        code: {
                                            oneOf: [{ type: "string" }, { type: "number" }],
                                            nullable: true
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        },
        400: {
            description: "Invalid file id",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        },
        404: {
            description: "File not found",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        },
        409: {
            description: "File is not indexed yet",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/logs/{id}/status",
    tags: ["Files"],
    summary: "Get current upload status and Elasticsearch log count",
    request: {
        params: z.object({
            id: z.string().openapi({
                param: { name: "id", in: "path" },
                example: "64f000000000000000000001"
            })
        })
    },
    responses: {
        200: {
            description: "Current file status and indexed log count",
            content: {
                "application/json": {
                    schema: fileSchema
                }
            }
        },
        404: {
            description: "File not found",
            content: {
                "application/json": {
                    schema: errorResponse
                }
            }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/logs/{id}/download",
    tags: ["Files"],
    summary: "Download a stored file",
    request: {
        params: z.object({
            id: z.string().openapi({
                param: { name: "id", in: "path" },
                example: "64f000000000000000000001"
            })
        })
    },
    responses: {
        200: {
            description: "Original uploaded file",
            content: {
                "text/plain": { schema: { type: "string", format: "binary" } },
                "text/csv": { schema: { type: "string", format: "binary" } },
                "application/json": { schema: { type: "string", format: "binary" } }
            }
        },
        404: {
            description: "File not found",
            content: {
                "application/json": { schema: errorResponse }
            }
        }
    }
});

registry.registerPath({
    method: "delete",
    path: "/api/logs/{id}",
    tags: ["Files"],
    summary: "Delete a stored file",
    request: {
        params: z.object({
            id: z.string().openapi({
                param: { name: "id", in: "path" },
                example: "64f000000000000000000001"
            })
        })
    },
    responses: {
        200: {
            description: "File deleted",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        properties: {
                            message: { type: "string", example: "File deleted successfully" },
                            file: fileSchema
                        }
                    }
                }
            }
        },
        400: {
            description: "Invalid MongoDB ID",
            content: {
                "application/json": { schema: errorResponse }
            }
        },
        404: {
            description: "File not found",
            content: {
                "application/json": { schema: errorResponse }
            }
        }
    }
});

const notificationItemSchema = {
    type: "object",
    required: ["_id", "title", "message", "type", "severity", "isRead", "createdAt", "updatedAt"],
    properties: {
        _id: { type: "string", example: "64f000000000000000000001" },
        title: { type: "string", example: "Log import completed" },
        message: { type: "string", example: "The uploaded logs were indexed successfully." },
        type: {
            type: "string",
            enum: [
                "IMPORT_COMPLETED",
                "IMPORT_FAILED",
                "WEEKLY_ACTIVITY_DIGEST",
                "CRITICAL_LOG",
                "SYSTEM_DOWN",
                "SYSTEM_RECOVERED",
                "PASSWORD_CHANGED",
                "TWO_FACTOR_ENABLED",
                "TWO_FACTOR_DISABLED",
                "SECURITY_ALERT",
                "USER_ACTIVITY"
            ]
        },
        severity: { type: "string", enum: ["info", "success", "warning", "error"] },
        isRead: { type: "boolean" },
        link: { type: "string", nullable: true },
        metadata: { type: "object", additionalProperties: true },
        createdAt: { type: "string", format: "date-time" },
        updatedAt: { type: "string", format: "date-time" }
    }
};

const notificationSettingsSchema = {
    type: "object",
    required: ["criticalServiceAlerts", "weeklyActivityDigest", "securityActivity"],
    properties: {
        criticalServiceAlerts: { type: "boolean", default: true },
        weeklyActivityDigest: { type: "boolean", default: true },
        securityActivity: { type: "boolean", default: true }
    }
};

registry.registerPath({
    method: "get",
    path: "/api/notifications/settings",
    tags: ["Notifications"],
    summary: "Get the authenticated user's in-app notification settings",
    responses: {
        200: {
            description: "Notification settings",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["settings"],
                        properties: { settings: notificationSettingsSchema }
                    }
                }
            }
        }
    }
});

registry.registerPath({
    method: "patch",
    path: "/api/notifications/settings",
    tags: ["Notifications"],
    summary: "Update the authenticated user's in-app notification settings",
    request: {
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: z.object({
                        criticalServiceAlerts: z.boolean().optional(),
                        weeklyActivityDigest: z.boolean().optional(),
                        securityActivity: z.boolean().optional()
                    }).strict()
                }
            }
        }
    },
    responses: {
        200: {
            description: "Updated notification settings",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["settings"],
                        properties: { settings: notificationSettingsSchema }
                    }
                }
            }
        },
        400: {
            description: "Invalid notification settings",
            content: { "application/json": { schema: errorResponse } }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/notifications",
    tags: ["Notifications"],
    summary: "List the authenticated user's notifications",
    request: {
        query: z.object({
            page: z.string().optional().openapi({
                param: { name: "page", in: "query" },
                description: "Page number (default 1)",
                example: "1"
            }),
            limit: z.string().optional().openapi({
                param: { name: "limit", in: "query" },
                description: "Page size from 1 to 100 (default 20)",
                example: "20"
            })
        })
    },
    responses: {
        200: {
            description: "Notification page",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["items", "page", "limit", "total", "totalPages"],
                        properties: {
                            items: { type: "array", items: notificationItemSchema },
                            page: { type: "integer" },
                            limit: { type: "integer" },
                            total: { type: "integer" },
                            totalPages: { type: "integer" }
                        }
                    }
                }
            }
        },
        400: {
            description: "Invalid pagination values",
            content: { "application/json": { schema: errorResponse } }
        }
    }
});

registry.registerPath({
    method: "get",
    path: "/api/notifications/unread-count",
    tags: ["Notifications"],
    summary: "Get the authenticated user's unread notification count",
    responses: {
        200: {
            description: "Unread notification count",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["unreadCount"],
                        properties: { unreadCount: { type: "integer", example: 3 } }
                    }
                }
            }
        }
    }
});

registry.registerPath({
    method: "patch",
    path: "/api/notifications/read-all",
    tags: ["Notifications"],
    summary: "Mark all of the authenticated user's notifications as read",
    responses: {
        200: {
            description: "Notifications updated",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["modifiedCount"],
                        properties: { modifiedCount: { type: "integer", example: 4 } }
                    }
                }
            }
        }
    }
});

registry.registerPath({
    method: "patch",
    path: "/api/notifications/{id}/read",
    tags: ["Notifications"],
    summary: "Mark one of the authenticated user's notifications as read",
    request: {
        params: z.object({
            id: z.string().openapi({
                param: { name: "id", in: "path" },
                example: "64f000000000000000000001"
            })
        })
    },
    responses: {
        200: {
            description: "Notification marked as read",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["item"],
                        properties: { item: notificationItemSchema }
                    }
                }
            }
        },
        400: {
            description: "Invalid notification id",
            content: { "application/json": { schema: errorResponse } }
        },
        404: {
            description: "Notification not found",
            content: { "application/json": { schema: errorResponse } }
        }
    }
});

registry.registerPath({
    method: "delete",
    path: "/api/notifications/{id}",
    tags: ["Notifications"],
    summary: "Delete one of the authenticated user's notifications",
    request: {
        params: z.object({
            id: z.string().openapi({
                param: { name: "id", in: "path" },
                example: "64f000000000000000000001"
            })
        })
    },
    responses: {
        200: {
            description: "Notification deleted",
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        required: ["deletedCount"],
                        properties: { deletedCount: { type: "integer", example: 1 } }
                    }
                }
            }
        },
        400: {
            description: "Invalid notification id",
            content: { "application/json": { schema: errorResponse } }
        },
        404: {
            description: "Notification not found",
            content: { "application/json": { schema: errorResponse } }
        }
    }
});

function createOpenApiDocument() {
    const generator = new OpenApiGeneratorV3(registry.definitions);

    return generator.generateDocument({
        openapi: "3.0.0",
        info: {
            title: "Monitoring Backend API",
            version: "1.0.0",
            description: "API documentation for the ELK, MongoDB and Redis monitoring backend"
        },
        servers: [
            {
                url: process.env.BACKEND_URL || "http://localhost:3000",
                description: "Backend server"
            }
        ],
        tags: [
            {
                name: "Health",
                description: "Backend and dependency health checks"
            },
            {
                name: "Dashboard",
                description: "Dashboard statistics and log summaries"
            },
            {
                name: "Search",
                description: "Search, filter and export logs"
            },
            {
                name: "Upload",
                description: "Validate, upload and ingest log files"
            },
            {
                name: "History",
                description: "Save, review and rerun user search history"
            },
            {
                name: "Files",
                description: "List, inspect, download and delete uploaded files"
            },
            {
                name: "Notifications",
                description: "Manage LogSight-user notifications; Socket.IO events are notification:new, notification:updated, notifications:read-all, and notification:deleted"
            }
        ]
    });
}

module.exports = {
    createOpenApiDocument
};
