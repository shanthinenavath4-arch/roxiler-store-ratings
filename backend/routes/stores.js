const express = require("express");
const jwt = require("jsonwebtoken");

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || "roxiler_secret_key";

// ==========================================
// AUTH MIDDLEWARE
// ==========================================

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token required",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    console.error("Authentication error:", error);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

// ==========================================
// GET ALL STORES
// ==========================================

router.get("/", async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

    if (!prisma) {
      throw new Error("Prisma client is not available");
    }

    const stores = await prisma.store.findMany({
      include: {
        ratings: {
          select: {
            value: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    const formattedStores = stores.map((store) => {
      const totalRatings = store.ratings.length;

      const totalRatingValue = store.ratings.reduce(
        (sum, rating) => sum + Number(rating.value),
        0
      );

      const averageRating =
        totalRatings > 0 ? totalRatingValue / totalRatings : 0;

      return {
        id: store.id,
        name: store.name,
        email: store.email,
        address: store.address,
        averageRating: Number(averageRating.toFixed(1)),
        totalRatings,
        createdAt: store.createdAt,
      };
    });

    return res.status(200).json({
      success: true,
      count: formattedStores.length,
      stores: formattedStores,
    });
  } catch (error) {
    console.error("=================================");
    console.error("GET STORES ERROR");
    console.error("MESSAGE:", error.message);
    console.error("CODE:", error.code);
    console.error("META:", error.meta);
    console.error("STACK:", error.stack);
    console.error("=================================");

    return res.status(500).json({
      success: false,
      message: "Failed to fetch stores",
      error: error.message,
      code: error.code || null,
    });
  }
});

// ==========================================
// SEARCH STORES
// ==========================================

router.get("/search", async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

    const { name, address } = req.query;

    const stores = await prisma.store.findMany({
      where: {
        ...(name
          ? {
              name: {
                contains: name,
                mode: "insensitive",
              },
            }
          : {}),

        ...(address
          ? {
              address: {
                contains: address,
                mode: "insensitive",
              },
            }
          : {}),
      },

      include: {
        ratings: {
          select: {
            value: true,
          },
        },
      },

      orderBy: {
        name: "asc",
      },
    });

    const formattedStores = stores.map((store) => {
      const totalRatings = store.ratings.length;

      const totalRatingValue = store.ratings.reduce(
        (sum, rating) => sum + Number(rating.value),
        0
      );

      const averageRating =
        totalRatings > 0 ? totalRatingValue / totalRatings : 0;

      return {
        id: store.id,
        name: store.name,
        email: store.email,
        address: store.address,
        averageRating: Number(averageRating.toFixed(1)),
        totalRatings,
        createdAt: store.createdAt,
      };
    });

    return res.status(200).json({
      success: true,
      count: formattedStores.length,
      stores: formattedStores,
    });
  } catch (error) {
    console.error("=================================");
    console.error("SEARCH STORES ERROR");
    console.error("MESSAGE:", error.message);
    console.error("CODE:", error.code);
    console.error("META:", error.meta);
    console.error("STACK:", error.stack);
    console.error("=================================");

    return res.status(500).json({
      success: false,
      message: "Failed to search stores",
      error: error.message,
      code: error.code || null,
    });
  }
});

// ==========================================
// GET SINGLE STORE
// ==========================================

router.get("/:id", async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

    const storeId = Number(req.params.id);

    if (!Number.isInteger(storeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store ID",
      });
    }

    const store = await prisma.store.findUnique({
      where: {
        id: storeId,
      },

      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },

        ratings: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    const totalRatings = store.ratings.length;

    const totalRatingValue = store.ratings.reduce(
      (sum, rating) => sum + Number(rating.value),
      0
    );

    const averageRating =
      totalRatings > 0 ? totalRatingValue / totalRatings : 0;

    return res.status(200).json({
      success: true,
      store: {
        id: store.id,
        name: store.name,
        email: store.email,
        address: store.address,
        owner: store.owner,
        averageRating: Number(averageRating.toFixed(1)),
        totalRatings,
        ratings: store.ratings,
        createdAt: store.createdAt,
      },
    });
  } catch (error) {
    console.error("=================================");
    console.error("GET SINGLE STORE ERROR");
    console.error("MESSAGE:", error.message);
    console.error("CODE:", error.code);
    console.error("META:", error.meta);
    console.error("STACK:", error.stack);
    console.error("=================================");

    return res.status(500).json({
      success: false,
      message: "Failed to fetch store",
      error: error.message,
      code: error.code || null,
    });
  }
});

// ==========================================
// CREATE STORE
// ==========================================

router.post("/", authenticate, async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

    const { name, email, address, ownerId } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Store name is required",
      });
    }

    if (!address || !address.trim()) {
      return res.status(400).json({
        success: false,
        message: "Store address is required",
      });
    }

    if (name.trim().length > 60) {
      return res.status(400).json({
        success: false,
        message: "Store name cannot exceed 60 characters",
      });
    }

    if (address.trim().length > 400) {
      return res.status(400).json({
        success: false,
        message: "Address cannot exceed 400 characters",
      });
    }

    let finalOwnerId = req.user.id;

    if (ownerId && req.user.role === "ADMIN") {
      finalOwnerId = Number(ownerId);

      if (!Number.isInteger(finalOwnerId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid owner ID",
        });
      }
    }

    const store = await prisma.store.create({
      data: {
        name: name.trim(),
        email: email ? email.trim() : null,
        address: address.trim(),
        ownerId: finalOwnerId,
      },

      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: "Store created successfully",
      store,
    });
  } catch (error) {
    console.error("=================================");
    console.error("CREATE STORE ERROR");
    console.error("MESSAGE:", error.message);
    console.error("CODE:", error.code);
    console.error("META:", error.meta);
    console.error("STACK:", error.stack);
    console.error("=================================");

    return res.status(500).json({
      success: false,
      message: "Failed to create store",
      error: error.message,
      code: error.code || null,
    });
  }
});

// ==========================================
// UPDATE STORE
// ==========================================

router.put("/:id", authenticate, async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

    const storeId = Number(req.params.id);

    if (!Number.isInteger(storeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store ID",
      });
    }

    const existingStore = await prisma.store.findUnique({
      where: {
        id: storeId,
      },
    });

    if (!existingStore) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    if (
      req.user.role !== "ADMIN" &&
      existingStore.ownerId !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to update this store",
      });
    }

    const { name, email, address } = req.body;

    if (name !== undefined && name.trim().length > 60) {
      return res.status(400).json({
        success: false,
        message: "Store name cannot exceed 60 characters",
      });
    }

    if (address !== undefined && address.trim().length > 400) {
      return res.status(400).json({
        success: false,
        message: "Address cannot exceed 400 characters",
      });
    }

    const store = await prisma.store.update({
      where: {
        id: storeId,
      },

      data: {
        ...(name !== undefined
          ? {
              name: name.trim(),
            }
          : {}),

        ...(email !== undefined
          ? {
              email: email ? email.trim() : null,
            }
          : {}),

        ...(address !== undefined
          ? {
              address: address.trim(),
            }
          : {}),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Store updated successfully",
      store,
    });
  } catch (error) {
    console.error("=================================");
    console.error("UPDATE STORE ERROR");
    console.error("MESSAGE:", error.message);
    console.error("CODE:", error.code);
    console.error("META:", error.meta);
    console.error("STACK:", error.stack);
    console.error("=================================");

    return res.status(500).json({
      success: false,
      message: "Failed to update store",
      error: error.message,
      code: error.code || null,
    });
  }
});

// ==========================================
// DELETE STORE
// ==========================================

router.delete("/:id", authenticate, async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

    const storeId = Number(req.params.id);

    if (!Number.isInteger(storeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store ID",
      });
    }

    if (req.user.role !== "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only admin can delete stores",
      });
    }

    const store = await prisma.store.findUnique({
      where: {
        id: storeId,
      },
    });

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    await prisma.store.delete({
      where: {
        id: storeId,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Store deleted successfully",
    });
  } catch (error) {
    console.error("=================================");
    console.error("DELETE STORE ERROR");
    console.error("MESSAGE:", error.message);
    console.error("CODE:", error.code);
    console.error("META:", error.meta);
    console.error("STACK:", error.stack);
    console.error("=================================");

    return res.status(500).json({
      success: false,
      message: "Failed to delete store",
      error: error.message,
      code: error.code || null,
    });
  }
});

// ==========================================
// EXPORT
// ==========================================

module.exports = router;