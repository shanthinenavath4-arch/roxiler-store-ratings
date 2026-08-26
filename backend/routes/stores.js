// ==========================================
// GET ALL STORES
// ==========================================

router.get("/", async (req, res) => {
  try {
    const prisma = req.app.locals.prisma;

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

      const averageRating =
        totalRatings > 0
          ? store.ratings.reduce(
              (sum, rating) => sum + Number(rating.value),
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
        createdAt: store.createdAt,
      };
    });

    res.json({
      success: true,
      count: formattedStores.length,
      stores: formattedStores,
    });
  } catch (error) {
    console.error("=================================");
    console.error("GET STORES ERROR:");
    console.error(error);
    console.error("MESSAGE:", error.message);
    console.error("=================================");

    res.status(500).json({
      success: false,
      message: "Failed to fetch stores",
      error: error.message,
    });
  }
});