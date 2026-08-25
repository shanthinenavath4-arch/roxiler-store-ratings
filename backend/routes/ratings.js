const express = require("express");
const jwt = require("jsonwebtoken");

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || "roxiler_secret_key";

// ==========================================
// AUTH MIDDLEWARE
// ==========================================

const authenticateToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token required",
      });
    }

    const token = authHeader.substring(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication token required",
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    console.error("JWT verification error:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token",
    });
  }
};

// ==========================================
// POST /api/ratings
// ==========================================

router.post("/", authenticateToken, async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

    const { storeId, value } = req.body;

    const userId = Number(req.user.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Invalid user in authentication token",
      });
    }

    if (!storeId) {
      return res.status(400).json({
        success: false,
        message: "storeId is required",
      });
    }

    if (value === undefined || value === null) {
      return res.status(400).json({
        success: false,
        message: "Rating value is required",
      });
    }

    const ratingValue = Number(value);
    const storeIdNumber = Number(storeId);

    if (!Number.isInteger(ratingValue) || ratingValue < 1 || ratingValue > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating value must be between 1 and 5",
      });
    }

    if (!Number.isInteger(storeIdNumber)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store ID",
      });
    }

    // Check store
    const store = await prisma.store.findUnique({
      where: {
        id: storeIdNumber,
      },
    });

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store not found",
      });
    }

    // Create or update rating
    const rating = await prisma.rating.upsert({
      where: {
        userId_storeId: {
          userId: userId,
          storeId: storeIdNumber,
        },
      },

      update: {
        value: ratingValue,
      },

      create: {
        value: ratingValue,
        userId: userId,
        storeId: storeIdNumber,
      },

      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        store: {
          select: {
            id: true,
            name: true,
            address: true,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Rating submitted successfully",
      rating,
    });
  } catch (error) {
    console.error("Rating error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit rating",
      error: error.message,
    });
  }
});

// ==========================================
// GET /api/ratings
// ==========================================

router.get("/", authenticateToken, async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

    const userId = Number(req.user.id);

    const ratings = await prisma.rating.findMany({
      where: {
        userId,
      },
      include: {
        store: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.json({
      success: true,
      count: ratings.length,
      ratings,
    });
  } catch (error) {
    console.error("Get ratings error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch ratings",
      error: error.message,
    });
  }
});

// ==========================================
// GET STORE RATINGS
// ==========================================

router.get("/store/:storeId", async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

    const storeId = Number(req.params.storeId);

    const ratings = await prisma.rating.findMany({
      where: {
        storeId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const total = ratings.reduce(
      (sum, rating) => sum + rating.value,
      0
    );

    const averageRating =
      ratings.length > 0
        ? Number((total / ratings.length).toFixed(2))
        : 0;

    return res.json({
      success: true,
      storeId,
      count: ratings.length,
      averageRating,
      ratings,
    });
  } catch (error) {
    console.error("Store ratings error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch store ratings",
      error: error.message,
    });
  }
});

module.exports = router;