const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const router = express.Router();

const JWT_SECRET =
  process.env.JWT_SECRET || "roxiler_secret_key";

// =====================================================
// AUTHENTICATION
// =====================================================

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token required",
      });
    }

    const token = authHeader.substring(7);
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

// =====================================================
// ADMIN ONLY
// =====================================================

const adminOnly = (req, res, next) => {
  if (req.user.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Admin access required",
    });
  }

  next();
};

// =====================================================
// VALIDATIONS
// =====================================================

const emailRegex =
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const passwordRegex =
  /^(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,16}$/;

const validateUser = ({
  name,
  email,
  password,
  address,
}) => {
  if (!name || !email || !password) {
    return "Name, email and password are required";
  }

  if (name.length < 20 || name.length > 60) {
    return "Name must be between 20 and 60 characters";
  }

  if (address && address.length > 400) {
    return "Address cannot exceed 400 characters";
  }

  if (!emailRegex.test(email)) {
    return "Invalid email address";
  }

  if (!passwordRegex.test(password)) {
    return "Password must be 8-16 characters and contain at least one uppercase letter and one special character";
  }

  return null;
};

// =====================================================
// DASHBOARD STATISTICS
// =====================================================

router.get(
  "/dashboard",
  authenticate,
  adminOnly,
  async (req, res) => {
    try {
      const prisma = req.app.locals.prisma;

      const [
        totalUsers,
        totalStores,
        totalRatings,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.store.count(),
        prisma.rating.count(),
      ]);

      res.json({
        success: true,
        statistics: {
          totalUsers,
          totalStores,
          totalRatings,
        },
      });
    } catch (error) {
      console.error(error);

      res.status(500).json({
        success: false,
        message: "Failed to load dashboard",
      });
    }
  }
);

// =====================================================
// GET USERS
// =====================================================

router.get(
  "/users",
  authenticate,
  adminOnly,
  async (req, res) => {
    try {
      const prisma = req.app.locals.prisma;

      const {
        search = "",
        name,
        email,
        address,
        role,
        sortBy = "name",
        order = "asc",
      } = req.query;

      const searchValue = search.trim();

      const users = await prisma.user.findMany({
        where: {
          AND: [
            searchValue
              ? {
                  OR: [
                    {
                      name: {
                        contains: searchValue,
                        mode: "insensitive",
                      },
                    },
                    {
                      email: {
                        contains: searchValue,
                        mode: "insensitive",
                      },
                    },
                    {
                      address: {
                        contains: searchValue,
                        mode: "insensitive",
                      },
                    },
                    {
                      role: {
                        equals:
                          searchValue.toUpperCase() ===
                          "ADMIN"
                            ? "ADMIN"
                            : searchValue.toUpperCase() ===
                              "STORE_OWNER"
                            ? "STORE_OWNER"
                            : searchValue.toUpperCase() ===
                              "USER"
                            ? "USER"
                            : undefined,
                      },
                    },
                  ],
                }
              : {},

            name
              ? {
                  name: {
                    contains: name,
                    mode: "insensitive",
                  },
                }
              : {},

            email
              ? {
                  email: {
                    contains: email,
                    mode: "insensitive",
                  },
                }
              : {},

            address
              ? {
                  address: {
                    contains: address,
                    mode: "insensitive",
                  },
                }
              : {},

            role &&
            ["ADMIN", "USER", "STORE_OWNER"].includes(
              role.toUpperCase()
            )
              ? {
                  role: role.toUpperCase(),
                }
              : {},
          ],
        },

        select: {
          id: true,
          name: true,
          email: true,
          address: true,
          role: true,
          createdAt: true,

          stores: {
            select: {
              id: true,
              name: true,
              ratings: {
                select: {
                  value: true,
                },
              },
            },
          },
        },

        orderBy: {
          [sortBy === "email" ||
          sortBy === "address" ||
          sortBy === "createdAt"
            ? sortBy
            : "name"]:
            order === "desc" ? "desc" : "asc",
        },
      });

      const formattedUsers = users.map((user) => {
        const ownerRatings = user.stores.flatMap(
          (store) => store.ratings
        );

        const averageRating =
          ownerRatings.length > 0
            ? ownerRatings.reduce(
                (sum, rating) =>
                  sum + rating.value,
                0
              ) / ownerRatings.length
            : 0;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          address: user.address,
          role: user.role,
          createdAt: user.createdAt,

          storeOwnerRating:
            user.role === "STORE_OWNER"
              ? Number(averageRating.toFixed(1))
              : null,

          stores: user.stores.map((store) => ({
            id: store.id,
            name: store.name,
          })),
        };
      });

      res.json({
        success: true,
        count: formattedUsers.length,
        users: formattedUsers,
      });
    } catch (error) {
      console.error("Admin users error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch users",
        error: error.message,
      });
    }
  }
);

// =====================================================
// GET SINGLE USER
// =====================================================

router.get(
  "/users/:id",
  authenticate,
  adminOnly,
  async (req, res) => {
    try {
      const prisma = req.app.locals.prisma;

      const id = Number(req.params.id);

      if (!Number.isInteger(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid user ID",
        });
      }

      const user = await prisma.user.findUnique({
        where: { id },

        select: {
          id: true,
          name: true,
          email: true,
          address: true,
          role: true,
          createdAt: true,

          stores: {
            include: {
              ratings: {
                select: {
                  value: true,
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
          },

          ratings: {
            include: {
              store: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      });

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const ownerRatings = user.stores.flatMap(
        (store) => store.ratings
      );

      const averageRating =
        ownerRatings.length > 0
          ? ownerRatings.reduce(
              (sum, rating) =>
                sum + rating.value,
              0
            ) / ownerRatings.length
          : 0;

      res.json({
        success: true,
        user: {
          ...user,
          password: undefined,
          storeOwnerRating:
            user.role === "STORE_OWNER"
              ? Number(averageRating.toFixed(1))
              : null,
        },
      });
    } catch (error) {
      console.error(error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch user",
      });
    }
  }
);

// =====================================================
// ADD USER / ADMIN / STORE OWNER
// =====================================================

router.post(
  "/users",
  authenticate,
  adminOnly,
  async (req, res) => {
    try {
      const prisma = req.app.locals.prisma;

      const {
        name,
        email,
        password,
        address,
        role = "USER",
      } = req.body;

      const validationError = validateUser({
        name,
        email,
        password,
        address,
      });

      if (validationError) {
        return res.status(400).json({
          success: false,
          message: validationError,
        });
      }

      if (
        !["USER", "ADMIN", "STORE_OWNER"].includes(
          role
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid role",
        });
      }

      const normalizedEmail =
        email.toLowerCase().trim();

      const existing =
        await prisma.user.findUnique({
          where: {
            email: normalizedEmail,
          },
        });

      if (existing) {
        return res.status(409).json({
          success: false,
          message: "Email already registered",
        });
      }

      const hashedPassword =
        await bcrypt.hash(password, 10);

      const user = await prisma.user.create({
        data: {
          name: name.trim(),
          email: normalizedEmail,
          password: hashedPassword,
          address: address?.trim() || null,
          role,
        },

        select: {
          id: true,
          name: true,
          email: true,
          address: true,
          role: true,
          createdAt: true,
        },
      });

      res.status(201).json({
        success: true,
        message: "User created successfully",
        user,
      });
    } catch (error) {
      console.error(
        "Admin create user error:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Failed to create user",
        error: error.message,
      });
    }
  }
);

// =====================================================
// UPDATE USER
// =====================================================

router.put(
  "/users/:id",
  authenticate,
  adminOnly,
  async (req, res) => {
    try {
      const prisma = req.app.locals.prisma;

      const id = Number(req.params.id);

      const {
        name,
        email,
        address,
        role,
        password,
      } = req.body;

      const existing =
        await prisma.user.findUnique({
          where: { id },
        });

      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const data = {};

      if (name !== undefined) {
        if (
          name.length < 20 ||
          name.length > 60
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Name must be between 20 and 60 characters",
          });
        }

        data.name = name.trim();
      }

      if (email !== undefined) {
        if (!emailRegex.test(email)) {
          return res.status(400).json({
            success: false,
            message: "Invalid email address",
          });
        }

        data.email = email.toLowerCase().trim();
      }

      if (address !== undefined) {
        if (address.length > 400) {
          return res.status(400).json({
            success: false,
            message:
              "Address cannot exceed 400 characters",
          });
        }

        data.address =
          address.trim() || null;
      }

      if (role !== undefined) {
        if (
          ![
            "USER",
            "ADMIN",
            "STORE_OWNER",
          ].includes(role)
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid role",
          });
        }

        data.role = role;
      }

      if (password !== undefined) {
        if (!passwordRegex.test(password)) {
          return res.status(400).json({
            success: false,
            message:
              "Password must be 8-16 characters and contain at least one uppercase letter and one special character",
          });
        }

        data.password =
          await bcrypt.hash(password, 10);
      }

      const user =
        await prisma.user.update({
          where: { id },
          data,

          select: {
            id: true,
            name: true,
            email: true,
            address: true,
            role: true,
            createdAt: true,
          },
        });

      res.json({
        success: true,
        message: "User updated successfully",
        user,
      });
    } catch (error) {
      console.error(error);

      res.status(500).json({
        success: false,
        message: "Failed to update user",
      });
    }
  }
);

// =====================================================
// GET ALL STORES FOR ADMIN
// =====================================================

router.get(
  "/stores",
  authenticate,
  adminOnly,
  async (req, res) => {
    try {
      const prisma = req.app.locals.prisma;

      const {
        search = "",
        name,
        email,
        address,
        sortBy = "name",
        order = "asc",
      } = req.query;

      const stores =
        await prisma.store.findMany({
          where: {
            AND: [
              search
                ? {
                    OR: [
                      {
                        name: {
                          contains: search,
                          mode: "insensitive",
                        },
                      },
                      {
                        email: {
                          contains: search,
                          mode: "insensitive",
                        },
                      },
                      {
                        address: {
                          contains: search,
                          mode: "insensitive",
                        },
                      },
                    ],
                  }
                : {},

              name
                ? {
                    name: {
                      contains: name,
                      mode: "insensitive",
                    },
                  }
                : {},

              email
                ? {
                    email: {
                      contains: email,
                      mode: "insensitive",
                    },
                  }
                : {},

              address
                ? {
                    address: {
                      contains: address,
                      mode: "insensitive",
                    },
                  }
                : {},
            ],
          },

          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },

            ratings: {
              select: {
                value: true,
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

          orderBy: {
            [sortBy === "email" ||
            sortBy === "address" ||
            sortBy === "createdAt"
              ? sortBy
              : "name"]:
              order === "desc"
                ? "desc"
                : "asc",
          },
        });

      const formattedStores = stores.map(
        (store) => {
          const totalRatings =
            store.ratings.length;

          const averageRating =
            totalRatings > 0
              ? store.ratings.reduce(
                  (sum, rating) =>
                    sum + rating.value,
                  0
                ) / totalRatings
              : 0;

          return {
            id: store.id,
            name: store.name,
            email: store.email,
            address: store.address,
            owner: store.owner,

            averageRating: Number(
              averageRating.toFixed(1)
            ),

            totalRatings,

            ratings: store.ratings,

            createdAt: store.createdAt,
          };
        }
      );

      res.json({
        success: true,
        count: formattedStores.length,
        stores: formattedStores,
      });
    } catch (error) {
      console.error(
        "Admin stores error:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Failed to fetch stores",
        error: error.message,
      });
    }
  }
);

// =====================================================
// ADD STORE
// =====================================================

router.post(
  "/stores",
  authenticate,
  adminOnly,
  async (req, res) => {
    try {
      const prisma = req.app.locals.prisma;

      const {
        name,
        email,
        address,
        ownerId,
      } = req.body;

      if (!name || !address) {
        return res.status(400).json({
          success: false,
          message:
            "Store name and address are required",
        });
      }

      if (name.length < 1 || name.length > 60) {
        return res.status(400).json({
          success: false,
          message:
            "Store name must not exceed 60 characters",
        });
      }

      if (address.length > 400) {
        return res.status(400).json({
          success: false,
          message:
            "Address cannot exceed 400 characters",
        });
      }

      if (
        email &&
        !emailRegex.test(email)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid store email",
        });
      }

      let finalOwnerId = null;

      if (ownerId) {
        const owner =
          await prisma.user.findUnique({
            where: {
              id: Number(ownerId),
            },
          });

        if (!owner) {
          return res.status(404).json({
            success: false,
            message: "Store owner not found",
          });
        }

        if (owner.role !== "STORE_OWNER") {
          return res.status(400).json({
            success: false,
            message:
              "Selected user is not a store owner",
          });
        }

        finalOwnerId = owner.id;
      }

      const store =
        await prisma.store.create({
          data: {
            name: name.trim(),
            email:
              email?.toLowerCase().trim() ||
              null,
            address: address.trim(),
            ownerId: finalOwnerId,
          },

          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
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
      console.error(
        "Admin create store error:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Failed to create store",
        error: error.message,
      });
    }
  }
);

// =====================================================
// GET ALL RATINGS
// =====================================================

router.get(
  "/ratings",
  authenticate,
  adminOnly,
  async (req, res) => {
    try {
      const prisma = req.app.locals.prisma;

      const ratings =
        await prisma.rating.findMany({
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },

            store: {
              select: {
                id: true,
                name: true,
                email: true,
                address: true,
                owner: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                  },
                },
              },
            },
          },

          orderBy: {
            createdAt: "desc",
          },
        });

      res.json({
        success: true,
        count: ratings.length,
        ratings,
      });
    } catch (error) {
      console.error(error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch ratings",
      });
    }
  }
);

// =====================================================
// DELETE STORE
// =====================================================

router.delete(
  "/stores/:id",
  authenticate,
  adminOnly,
  async (req, res) => {
    try {
      const prisma = req.app.locals.prisma;

      const id = Number(req.params.id);

      const store =
        await prisma.store.findUnique({
          where: { id },
        });

      if (!store) {
        return res.status(404).json({
          success: false,
          message: "Store not found",
        });
      }

      await prisma.store.delete({
        where: { id },
      });

      res.json({
        success: true,
        message: "Store deleted successfully",
      });
    } catch (error) {
      console.error(error);

      res.status(500).json({
        success: false,
        message: "Failed to delete store",
      });
    }
  }
);

module.exports = router;