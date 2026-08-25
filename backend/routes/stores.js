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

    const stores = await prisma.store.findMany({
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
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

      const averageRating =
        totalRatings > 0
          ? store.ratings.reduce(
              (sum, rating) => sum + rating.value,
              0
            ) / totalRatings
          : 0;

      return {
        id: store.id,
        name: store.name,
        email: store.email,
        address: store.address,
        owner: store.owner,
        averageRating: Number(averageRating.toFixed(1)),
        totalRatings,
        createdAt: store.createdAt,
      };
    });

    res.json({
      success: true,
      count: formattedStores.length,
      stores: formattedStores,
    });
  } catch (error) {
    console.error("Get stores error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch stores",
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

      const averageRating =
        totalRatings > 0
          ? store.ratings.reduce(
              (sum, rating) => sum + rating.value,
              0
            ) / totalRatings
          : 0;

      return {
        id: store.id,
        name: store.name,
        email: store.email,
        address: store.address,
        averageRating: Number(averageRating.toFixed(1)),
        totalRatings,
      };
    });

    res.json({
      success: true,
      count: formattedStores.length,
      stores: formattedStores,
    });
  } catch (error) {
    console.error("Search stores error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to search stores",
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

    if (Number.isNaN(storeId)) {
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

    const averageRating =
      totalRatings > 0
        ? store.ratings.reduce(
            (sum, rating) => sum + rating.value,
            0
          ) / totalRatings
        : 0;

    res.json({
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
      },
    });
  } catch (error) {
    console.error("Get store error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch store",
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

    if (!name || !address) {
      return res.status(400).json({
        success: false,
        message: "Store name and address are required",
      });
    }

    if (name.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Store name cannot exceed 60 characters",
      });
    }

    if (address.length > 400) {
      return res.status(400).json({
        success: false,
        message: "Address cannot exceed 400 characters",
      });
    }

    // Only ADMIN can assign another owner.
    // Otherwise current user becomes owner.
    let finalOwnerId = req.user.id;

    if (ownerId && req.user.role === "ADMIN") {
      finalOwnerId = Number(ownerId);
    }

    const store = await prisma.store.create({
      data: {
        name,
        email: email || null,
        address,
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

    res.status(201).json({
      success: true,
      message: "Store created successfully",
      store,
    });
  } catch (error) {
    console.error("Create store error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create store",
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

    if (Number.isNaN(storeId)) {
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

    // Only admin or store owner can update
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

    const store = await prisma.store.update({
      where: {
        id: storeId,
      },

      data: {
        ...(name !== undefined ? { name } : {}),
        ...(email !== undefined ? { email } : {}),
        ...(address !== undefined ? { address } : {}),
      },
    });

    res.json({
      success: true,
      message: "Store updated successfully",
      store,
    });
  } catch (error) {
    console.error("Update store error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update store",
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

    if (Number.isNaN(storeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store ID",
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

    // Only ADMIN can delete stores
    if (req.user.role !== "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only admin can delete stores",
      });
    }

    await prisma.store.delete({
      where: {
        id: storeId,
      },
    });

    res.json({
      success: true,
      message: "Store deleted successfully",
    });
  } catch (error) {
    console.error("Delete store error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete store",
    });
  }
});

module.exports = router;