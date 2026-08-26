import React, {
  useCallback,
  useEffect,
  useState,
} from "react";
import "./App.css";
const API_URL = "https://roxiler-store-ratings-backend.onrender.com/api";
function App() {
  // =========================
  // AUTH STATE
  // =========================

  const [token, setToken] = useState(
    localStorage.getItem("token") || ""
  );

  const [user, setUser] = useState(null);

  const [authMode, setAuthMode] = useState("login");

  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
    address: "",
    role: "USER",
  });

  // =========================
  // STORE STATE
  // =========================

  const [stores, setStores] = useState([]);
  const [ratings, setRatings] = useState([]);
  const [selectedStore, setSelectedStore] = useState(null);
  const [ratingValues, setRatingValues] = useState({});

  const [loading, setLoading] = useState(false);
  const [storeLoading, setStoreLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // =========================
  // GET CURRENT USER
  // =========================

  const getCurrentUser = useCallback(async () => {
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        localStorage.removeItem("token");
        setToken("");
        setUser(null);
        return;
      }

      setUser(data.user);
    } catch (err) {
      console.error("Current user error:", err);
    }
  }, [token]);

  // =========================
  // LOAD STORES
  // =========================

  const loadStores = useCallback(async () => {
    setStoreLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/stores`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to load stores"
        );
      }

      setStores(data.stores || []);
    } catch (err) {
      console.error("Stores error:", err);
      setError(err.message);
    } finally {
      setStoreLoading(false);
    }
  }, []);

  // =========================
  // LOAD MY RATINGS
  // =========================

  const loadMyRatings = useCallback(async () => {
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/ratings`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (response.ok) {
        setRatings(data.ratings || []);
      }
    } catch (err) {
      console.error("Ratings error:", err);
    }
  }, [token]);

  // =========================
  // INITIAL LOAD
  // =========================

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  // =========================
  // LOAD USER + RATINGS
  // =========================

  useEffect(() => {
    if (token) {
      getCurrentUser();
      loadMyRatings();
    }
  }, [token, getCurrentUser, loadMyRatings]);

  // =========================
  // AUTH FORM CHANGE
  // =========================

  const handleAuthChange = (e) => {
    setAuthForm({
      ...authForm,
      [e.target.name]: e.target.value,
    });
  };

  // =========================
  // LOGIN
  // =========================

  const handleLogin = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/auth/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: authForm.email,
            password: authForm.password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Login failed"
        );
      }

      localStorage.setItem("token", data.token);

      setToken(data.token);
      setUser(data.user);

      setMessage("Login successful!");

      setAuthForm({
        name: "",
        email: "",
        password: "",
        address: "",
        role: "USER",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // =========================
  // REGISTER
  // =========================

  const handleRegister = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/auth/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(authForm),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Registration failed"
        );
      }

      localStorage.setItem("token", data.token);

      setToken(data.token);
      setUser(data.user);

      setMessage("Registration successful!");

      setAuthForm({
        name: "",
        email: "",
        password: "",
        address: "",
        role: "USER",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // =========================
  // LOGOUT
  // =========================

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setToken("");
    setUser(null);

    setStores([]);
    setRatings([]);
    setRatingValues({});
    setSelectedStore(null);

    setMessage("");
    setError("");

    setAuthMode("login");

    setAuthForm({
      name: "",
      email: "",
      password: "",
      address: "",
      role: "USER",
    });
  };

  // =========================
  // SUBMIT RATING
  // =========================

  const submitRating = async (storeId) => {
    if (!token) {
      setError("Please login first");
      return;
    }

    const value = Number(ratingValues[storeId]);

    if (!value || value < 1 || value > 5) {
      setError(
        "Please select a rating between 1 and 5"
      );
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/ratings`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            storeId: Number(storeId),
            value,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to submit rating"
        );
      }

      setMessage(
        "Rating submitted successfully!"
      );

      await loadMyRatings();

      setRatingValues((previous) => ({
        ...previous,
        [storeId]: "",
      }));

      await loadStores();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // =========================
  // VIEW STORE RATINGS
  // =========================

  const viewStoreRatings = async (storeId) => {
    try {
      setSelectedStore({
        id: storeId,
        loading: true,
      });

      const response = await fetch(
        `${API_URL}/ratings/store/${storeId}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to fetch store ratings"
        );
      }

      setSelectedStore(data);
    } catch (err) {
      setError(err.message);
      setSelectedStore(null);
    }
  };

  // =========================
  // GET USER RATING
  // =========================

  const getUserRating = (storeId) => {
    const rating = ratings.find(
      (item) =>
        Number(item.storeId) === Number(storeId)
    );

    return rating ? rating.value : null;
  };

  // =========================
  // AUTH SCREEN
  // =========================

  if (!token) {
    return (
      <div className="app">
        <div className="auth-page">
          <div className="auth-card">

            <div className="logo">
              <span>R</span>
            </div>

            <h1>Roxiler Store Ratings</h1>

            <p className="subtitle">
              Rate your favorite stores
            </p>

            <div className="auth-tabs">
              <button
                type="button"
                className={
                  authMode === "login"
                    ? "tab active"
                    : "tab"
                }
                onClick={() => {
                  setAuthMode("login");
                  setError("");
                  setMessage("");
                }}
              >
                Login
              </button>

              <button
                type="button"
                className={
                  authMode === "register"
                    ? "tab active"
                    : "tab"
                }
                onClick={() => {
                  setAuthMode("register");
                  setError("");
                  setMessage("");
                }}
              >
                Register
              </button>
            </div>

            {error && (
              <div className="error-message">
                {error}
              </div>
            )}

            {message && (
              <div className="success-message">
                {message}
              </div>
            )}

            <form
              onSubmit={
                authMode === "login"
                  ? handleLogin
                  : handleRegister
              }
            >
              {authMode === "register" && (
                <>
                  <label>Name</label>

                  <input
                    type="text"
                    name="name"
                    placeholder="Enter your name"
                    value={authForm.name}
                    onChange={handleAuthChange}
                    required
                  />

                  <label>Address</label>

                  <input
                    type="text"
                    name="address"
                    placeholder="Enter your address"
                    value={authForm.address}
                    onChange={handleAuthChange}
                  />

                  <label>Role</label>

                  <select
                    name="role"
                    value={authForm.role}
                    onChange={handleAuthChange}
                  >
                    <option value="USER">
                      User
                    </option>

                    <option value="STORE_OWNER">
                      Store Owner
                    </option>
                  </select>
                </>
              )}

              <label>Email</label>

              <input
                type="email"
                name="email"
                placeholder="Enter your email"
                value={authForm.email}
                onChange={handleAuthChange}
                required
              />

              <label>Password</label>

              <input
                type="password"
                name="password"
                placeholder="Enter your password"
                value={authForm.password}
                onChange={handleAuthChange}
                required
              />

              <button
                type="submit"
                className="primary-btn"
                disabled={loading}
              >
                {loading
                  ? "Please wait..."
                  : authMode === "login"
                  ? "Login"
                  : "Create Account"}
              </button>
            </form>

            <p className="switch-text">
              {authMode === "login"
                ? "Don't have an account?"
                : "Already have an account?"}

              <button
                type="button"
                onClick={() =>
                  setAuthMode(
                    authMode === "login"
                      ? "register"
                      : "login"
                  )
                }
              >
                {authMode === "login"
                  ? " Register"
                  : " Login"}
              </button>
            </p>

          </div>
        </div>
      </div>
    );
  }

  // =========================
  // MAIN APP
  // =========================

  return (
    <div className="app">

      {/* NAVBAR */}

      <nav className="navbar">

        <div className="brand">
          <div className="brand-logo">
            R
          </div>

          <div>
            <h2>Roxiler</h2>
            <span>Store Ratings</span>
          </div>
        </div>

        <div className="nav-right">

          {user && (
            <div className="user-info">

              <div className="user-avatar">
                {user.name
                  ?.charAt(0)
                  .toUpperCase()}
              </div>

              <div className="user-details">
                <strong>
                  {user.name}
                </strong>

                <small>
                  {user.role}
                </small>
              </div>

            </div>
          )}

          {/* LOGOUT BUTTON */}

          <button
            type="button"
            className="logout-btn"
            onClick={handleLogout}
          >
            Logout
          </button>

        </div>

      </nav>

      {/* MAIN */}

      <main className="main-container">

        <div className="page-heading">

          <div>
            <h1>
              Discover Stores
            </h1>

            <p>
              Browse stores and share your
              experience
            </p>
          </div>

          <button
            type="button"
            className="refresh-btn"
            onClick={loadStores}
          >
            ↻ Refresh
          </button>

        </div>

        {/* MESSAGES */}

        {error && (
          <div className="error-message global-message">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
            >
              ×
            </button>
          </div>
        )}

        {message && (
          <div className="success-message global-message">
            <span>{message}</span>

            <button
              type="button"
              onClick={() => setMessage("")}
            >
              ×
            </button>
          </div>
        )}

        {/* STORE LIST */}

        {storeLoading ? (
          <div className="loading">
            Loading stores...
          </div>
        ) : stores.length === 0 ? (
          <div className="empty-state">

            <div className="empty-icon">
              🏪
            </div>

            <h2>
              No stores found
            </h2>

            <p>
              There are no stores available yet.
            </p>

          </div>
        ) : (
          <div className="store-grid">

            {stores.map((store) => {

              const myRating =
                getUserRating(store.id);

              return (
                <div
                  className="store-card"
                  key={store.id}
                >

                  {/* STORE HEADER */}

                  <div className="store-header">

                    <div className="store-icon">
                      🏪
                    </div>

                    <div className="store-title">

                      <h2>
                        {store.name}
                      </h2>

                      <p>
                        {store.address ||
                          "Address not available"}
                      </p>

                    </div>

                  </div>

                  {/* STORE DETAILS */}

                  <div className="store-details">

                    {store.email && (
                      <div className="detail">
                        <span>✉</span>
                        {store.email}
                      </div>
                    )}

                    {store.owner && (
                      <div className="detail">
                        <span>👤</span>
                        {store.owner.name}
                      </div>
                    )}

                  </div>

                  {/* RATING */}

                  <div className="rating-section">

                    <h3>
                      {myRating
                        ? "Your Rating"
                        : "Rate this store"}
                    </h3>

                    <div className="stars">

                      {[1, 2, 3, 4, 5].map(
                        (star) => (
                          <button
                            type="button"
                            key={star}
                            aria-label={`Rate ${star} out of 5`}
                            className={
                              Number(
                                ratingValues[
                                  store.id
                                ]
                              ) >= star
                                ? "star selected"
                                : myRating >= star
                                ? "star previous"
                                : "star"
                            }
                            onClick={() =>
                              setRatingValues(
                                (previous) => ({
                                  ...previous,
                                  [store.id]: star,
                                })
                              )
                            }
                          >
                            ★
                          </button>
                        )
                      )}

                    </div>

                    {ratingValues[
                      store.id
                    ] && (
                      <p className="rating-number">
                        Selected:{" "}
                        <strong>
                          {
                            ratingValues[
                              store.id
                            ]
                          }
                          /5
                        </strong>
                      </p>
                    )}

                    {myRating && (
                      <p className="current-rating">
                        Current rating:{" "}
                        <strong>
                          {myRating}/5
                        </strong>
                      </p>
                    )}

                    <button
                      type="button"
                      className="rate-btn"
                      disabled={
                        loading ||
                        !ratingValues[
                          store.id
                        ]
                      }
                      onClick={() =>
                        submitRating(store.id)
                      }
                    >
                      {loading
                        ? "Submitting..."
                        : myRating
                        ? "Update Rating"
                        : "Submit Rating"}
                    </button>

                  </div>

                  {/* VIEW RATINGS */}

                  <button
                    type="button"
                    className="view-btn"
                    onClick={() =>
                      viewStoreRatings(store.id)
                    }
                  >
                    View all ratings →
                  </button>

                </div>
              );
            })}

          </div>
        )}

        {/* MY RATINGS */}

        {token && (
          <section className="my-ratings">

            <div className="section-title">

              <div>
                <h2>
                  My Ratings
                </h2>

                <span>
                  {ratings.length} rating
                  {ratings.length !== 1
                    ? "s"
                    : ""}
                </span>
              </div>

            </div>

            {ratings.length === 0 ? (
              <p className="no-ratings">
                You haven't rated any
                stores yet.
              </p>
            ) : (
              <div className="ratings-list">

                {ratings.map((rating) => (
                  <div
                    className="rating-item"
                    key={rating.id}
                  >

                    <div>
                      <strong>
                        {rating.store?.name ||
                          `Store #${rating.storeId}`}
                      </strong>

                      <p>
                        {rating.store?.address ||
                          ""}
                      </p>
                    </div>

                    <div className="rating-stars">
                      {"★".repeat(
                        rating.value
                      )}

                      {"☆".repeat(
                        5 - rating.value
                      )}
                    </div>

                    <span>
                      {rating.value}/5
                    </span>

                  </div>
                ))}

              </div>
            )}

          </section>
        )}

      </main>

      {/* STORE RATINGS MODAL */}

      {selectedStore && (
        <div
          className="modal-overlay"
          onClick={() =>
            setSelectedStore(null)
          }
        >

          <div
            className="modal"
            onClick={(e) =>
              e.stopPropagation()
            }
          >

            <button
              type="button"
              className="close-btn"
              onClick={() =>
                setSelectedStore(null)
              }
            >
              ×
            </button>

            {selectedStore.loading ? (
              <div className="loading">
                Loading ratings...
              </div>
            ) : (
              <>
                <h2>
                  Store Ratings
                </h2>

                <div className="average-rating">

                  <div className="average-number">
                    {selectedStore.averageRating}
                  </div>

                  <div>

                    <div className="big-stars">
                      ★★★★★
                    </div>

                    <p>
                      Based on{" "}
                      {selectedStore.count}{" "}
                      rating
                      {selectedStore.count !==
                      1
                        ? "s"
                        : ""}
                    </p>

                  </div>

                </div>

                <div className="all-ratings">

                  {selectedStore.ratings
                    ?.length === 0 ? (
                    <p>
                      No ratings available.
                    </p>
                  ) : (
                    selectedStore.ratings.map(
                      (rating) => (
                        <div
                          className="single-rating"
                          key={rating.id}
                        >

                          <div className="review-avatar">
                            {rating.user?.name
                              ?.charAt(0)
                              .toUpperCase() ||
                              "U"}
                          </div>

                          <div className="review-content">

                            <strong>
                              {rating.user?.name ||
                                "User"}
                            </strong>

                            <div className="review-stars">
                              {"★".repeat(
                                rating.value
                              )}

                              {"☆".repeat(
                                5 -
                                  rating.value
                              )}
                            </div>

                          </div>

                          <span>
                            {rating.value}/5
                          </span>

                        </div>
                      )
                    )
                  )}

                </div>
              </>
            )}

          </div>

        </div>
      )}

      {/* FOOTER */}

      <footer>
        <p>
          © 2026 Roxiler Store Ratings
        </p>
      </footer>

    </div>
  );
}

export default App;