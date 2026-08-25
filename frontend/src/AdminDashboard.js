import React, { useEffect, useMemo, useState } from "react";
import "./AdminDashboard.css";

const API_URL = "http://localhost:5000/api";

function AdminDashboard() {
  const token = localStorage.getItem("token");

  const [users, setUsers] = useState([]);
  const [stores, setStores] = useState([]);
  const [ratings, setRatings] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [activeTab, setActiveTab] = useState("overview");

  const [userSearch, setUserSearch] = useState("");
  const [storeSearch, setStoreSearch] = useState("");

  const [userSort, setUserSort] = useState({
    key: "name",
    direction: "asc",
  });

  const [storeSort, setStoreSort] = useState({
    key: "name",
    direction: "asc",
  });

  const [showUserModal, setShowUserModal] = useState(false);
  const [showStoreModal, setShowStoreModal] = useState(false);

  const [userForm, setUserForm] = useState({
    name: "",
    email: "",
    password: "",
    address: "",
    role: "USER",
  });

  const [storeForm, setStoreForm] = useState({
    name: "",
    email: "",
    address: "",
    ownerId: "",
  });

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  // =====================================================
  // LOAD DATA
  // =====================================================

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      setError("");

      try {
        const [usersRes, storesRes, ratingsRes] =
          await Promise.all([
            fetch(`${API_URL}/admin/users`, {
              headers: authHeaders,
            }),
            fetch(`${API_URL}/admin/stores`, {
              headers: authHeaders,
            }),
            fetch(`${API_URL}/admin/ratings`, {
              headers: authHeaders,
            }),
          ]);

        const usersData = await usersRes.json();
        const storesData = await storesRes.json();
        const ratingsData = await ratingsRes.json();

        if (!usersRes.ok) {
          throw new Error(
            usersData.message || "Failed to load users"
          );
        }

        if (!storesRes.ok) {
          throw new Error(
            storesData.message || "Failed to load stores"
          );
        }

        if (!ratingsRes.ok) {
          throw new Error(
            ratingsData.message || "Failed to load ratings"
          );
        }

        setUsers(usersData.users || []);
        setStores(storesData.stores || []);
        setRatings(ratingsData.ratings || []);
      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [token]);

  // =====================================================
  // STATISTICS
  // =====================================================

  const statistics = useMemo(() => {
    return {
      users: users.length,
      stores: stores.length,
      ratings: ratings.length,
    };
  }, [users, stores, ratings]);

  // =====================================================
  // FILTER USERS
  // =====================================================

  const filteredUsers = useMemo(() => {
    const search = userSearch.toLowerCase().trim();

    const result = users.filter((user) => {
      return (
        String(user.name || "")
          .toLowerCase()
          .includes(search) ||
        String(user.email || "")
          .toLowerCase()
          .includes(search) ||
        String(user.role || "")
          .toLowerCase()
          .includes(search) ||
        String(user.address || "")
          .toLowerCase()
          .includes(search)
      );
    });

    return [...result].sort((a, b) => {
      const first = String(a[userSort.key] || "").toLowerCase();
      const second = String(b[userSort.key] || "").toLowerCase();

      const comparison = first.localeCompare(second);

      return userSort.direction === "asc"
        ? comparison
        : -comparison;
    });
  }, [users, userSearch, userSort]);

  // =====================================================
  // FILTER STORES
  // =====================================================

  const filteredStores = useMemo(() => {
    const search = storeSearch.toLowerCase().trim();

    const result = stores.filter((store) => {
      return (
        String(store.name || "")
          .toLowerCase()
          .includes(search) ||
        String(store.email || "")
          .toLowerCase()
          .includes(search) ||
        String(store.address || "")
          .toLowerCase()
          .includes(search) ||
        String(store.owner?.name || "")
          .toLowerCase()
          .includes(search)
      );
    });

    return [...result].sort((a, b) => {
      let first;
      let second;

      if (storeSort.key === "owner") {
        first = String(
          a.owner?.name || ""
        ).toLowerCase();

        second = String(
          b.owner?.name || ""
        ).toLowerCase();
      } else {
        first = String(
          a[storeSort.key] || ""
        ).toLowerCase();

        second = String(
          b[storeSort.key] || ""
        ).toLowerCase();
      }

      const comparison = first.localeCompare(second);

      return storeSort.direction === "asc"
        ? comparison
        : -comparison;
    });
  }, [stores, storeSearch, storeSort]);

  // =====================================================
  // SORT
  // =====================================================

  const handleUserSort = (key) => {
    setUserSort((previous) => ({
      key,
      direction:
        previous.key === key &&
        previous.direction === "asc"
          ? "desc"
          : "asc",
    }));
  };

  const handleStoreSort = (key) => {
    setStoreSort((previous) => ({
      key,
      direction:
        previous.key === key &&
        previous.direction === "asc"
          ? "desc"
          : "asc",
    }));
  };

  const sortIcon = (state, key) => {
    if (state.key !== key) return "↕";
    return state.direction === "asc" ? "↑" : "↓";
  };

  // =====================================================
  // FORM HANDLERS
  // =====================================================

  const handleUserChange = (event) => {
    const { name, value } = event.target;

    setUserForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleStoreChange = (event) => {
    const { name, value } = event.target;

    setStoreForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // =====================================================
  // ADD USER
  // =====================================================

  const handleAddUser = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (
      userForm.name.length < 20 ||
      userForm.name.length > 60
    ) {
      setError(
        "Name must contain between 20 and 60 characters."
      );
      return;
    }

    if (userForm.address.length > 400) {
      setError(
        "Address must not exceed 400 characters."
      );
      return;
    }

    const passwordPattern =
      /^(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,16}$/;

    if (!passwordPattern.test(userForm.password)) {
      setError(
        "Password must be 8–16 characters and contain at least one uppercase letter and one special character."
      );
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/admin/users`,
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify(userForm),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to add user"
        );
      }

      setUsers((previous) => [
        ...previous,
        data.user,
      ]);

      setMessage("User added successfully.");

      setShowUserModal(false);

      setUserForm({
        name: "",
        email: "",
        password: "",
        address: "",
        role: "USER",
      });
    } catch (err) {
      setError(err.message);
    }
  };

  // =====================================================
  // ADD STORE
  // =====================================================

  const handleAddStore = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!storeForm.name.trim()) {
      setError("Store name is required.");
      return;
    }

    if (storeForm.address.length > 400) {
      setError(
        "Address must not exceed 400 characters."
      );
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/admin/stores`,
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            name: storeForm.name,
            email: storeForm.email,
            address: storeForm.address,
            ownerId: storeForm.ownerId
              ? Number(storeForm.ownerId)
              : null,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to add store"
        );
      }

      setStores((previous) => [
        ...previous,
        data.store,
      ]);

      setMessage("Store added successfully.");

      setShowStoreModal(false);

      setStoreForm({
        name: "",
        email: "",
        address: "",
        ownerId: "",
      });
    } catch (err) {
      setError(err.message);
    }
  };

  // =====================================================
  // LOGOUT
  // =====================================================

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    window.location.href = "/";
  };

  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <div className="admin-loading">
        <div className="loader"></div>
        <p>Loading Admin Dashboard...</p>
      </div>
    );
  }

  // =====================================================
  // DASHBOARD
  // =====================================================

  return (
    <div className="admin-page">

      {/* HEADER */}

      <header className="admin-header">

        <div className="admin-brand">

          <div className="admin-logo">
            R
          </div>

          <div>
            <h1>Roxiler</h1>
            <span>Admin Dashboard</span>
          </div>

        </div>

        <button
          type="button"
          className="admin-logout"
          onClick={handleLogout}
        >
          Logout
        </button>

      </header>

      <main className="admin-container">

        {/* ERROR */}

        {error && (
          <div className="admin-alert error">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
            >
              ×
            </button>
          </div>
        )}

        {/* SUCCESS */}

        {message && (
          <div className="admin-alert success">
            <span>{message}</span>

            <button
              type="button"
              onClick={() => setMessage("")}
            >
              ×
            </button>
          </div>
        )}

        {/* TITLE */}

        <div className="admin-title">

          <div>
            <h2>Dashboard Overview</h2>
            <p>
              Manage users, stores and ratings
            </p>
          </div>

        </div>

        {/* STATS */}

        <section className="stats-grid">

          <div className="stat-card">
            <div className="stat-icon purple">
              👥
            </div>

            <div>
              <span>Total Users</span>
              <strong>
                {statistics.users}
              </strong>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon blue">
              🏪
            </div>

            <div>
              <span>Total Stores</span>
              <strong>
                {statistics.stores}
              </strong>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange">
              ⭐
            </div>

            <div>
              <span>Total Ratings</span>
              <strong>
                {statistics.ratings}
              </strong>
            </div>
          </div>

        </section>

        {/* TABS */}

        <div className="admin-tabs">

          <button
            type="button"
            className={
              activeTab === "overview"
                ? "active"
                : ""
            }
            onClick={() =>
              setActiveTab("overview")
            }
          >
            Overview
          </button>

          <button
            type="button"
            className={
              activeTab === "users"
                ? "active"
                : ""
            }
            onClick={() =>
              setActiveTab("users")
            }
          >
            Users
          </button>

          <button
            type="button"
            className={
              activeTab === "stores"
                ? "active"
                : ""
            }
            onClick={() =>
              setActiveTab("stores")
            }
          >
            Stores
          </button>

        </div>

        {/* =================================================
            OVERVIEW
            ================================================= */}

        {activeTab === "overview" && (
          <section className="overview-grid">

            <div className="overview-card">

              <div className="overview-card-header">
                <div>
                  <h3>Recent Users</h3>
                  <p>
                    Latest registered users
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTab("users")
                  }
                >
                  View all
                </button>
              </div>

              <div className="mini-list">

                {users.slice(0, 5).map((user) => (
                  <div
                    className="mini-item"
                    key={user.id}
                  >

                    <div className="mini-avatar">
                      {user.name
                        ?.charAt(0)
                        .toUpperCase()}
                    </div>

                    <div>
                      <strong>
                        {user.name}
                      </strong>

                      <span>
                        {user.email}
                      </span>
                    </div>

                    <small>
                      {user.role}
                    </small>

                  </div>
                ))}

              </div>

            </div>

            <div className="overview-card">

              <div className="overview-card-header">
                <div>
                  <h3>Stores</h3>
                  <p>
                    Registered stores
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTab("stores")
                  }
                >
                  View all
                </button>
              </div>

              <div className="mini-list">

                {stores.slice(0, 5).map((store) => (
                  <div
                    className="mini-item"
                    key={store.id}
                  >

                    <div className="mini-avatar store">
                      🏪
                    </div>

                    <div>
                      <strong>
                        {store.name}
                      </strong>

                      <span>
                        {store.email ||
                          "No email"}
                      </span>
                    </div>

                    <small>
                      {store.owner?.name ||
                        "No owner"}
                    </small>

                  </div>
                ))}

              </div>

            </div>

          </section>
        )}

        {/* =================================================
            USERS
            ================================================= */}

        {activeTab === "users" && (
          <section className="management-card">

            <div className="management-header">

              <div>
                <h3>
                  User Management
                </h3>

                <p>
                  Manage all registered users
                </p>
              </div>

              <button
                type="button"
                className="add-btn"
                onClick={() =>
                  setShowUserModal(true)
                }
              >
                + Add User
              </button>

            </div>

            <div className="table-tools">

              <div className="search-box">
                🔍

                <input
                  type="text"
                  placeholder="Search users..."
                  value={userSearch}
                  onChange={(event) =>
                    setUserSearch(
                      event.target.value
                    )
                  }
                />
              </div>

              <span className="result-count">
                {filteredUsers.length} users
              </span>

            </div>

            <div className="table-wrapper">

              <table>

                <thead>
                  <tr>

                    <th>
                      <button
                        type="button"
                        onClick={() =>
                          handleUserSort(
                            "name"
                          )
                        }
                      >
                        Name{" "}
                        {sortIcon(
                          userSort,
                          "name"
                        )}
                      </button>
                    </th>

                    <th>
                      <button
                        type="button"
                        onClick={() =>
                          handleUserSort(
                            "email"
                          )
                        }
                      >
                        Email{" "}
                        {sortIcon(
                          userSort,
                          "email"
                        )}
                      </button>
                    </th>

                    <th>
                      <button
                        type="button"
                        onClick={() =>
                          handleUserSort(
                            "role"
                          )
                        }
                      >
                        Role{" "}
                        {sortIcon(
                          userSort,
                          "role"
                        )}
                      </button>
                    </th>

                    <th>Address</th>

                  </tr>
                </thead>

                <tbody>

                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan="4"
                        className="table-empty"
                      >
                        No users found
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map(
                      (user) => (
                        <tr key={user.id}>

                          <td>
                            <div className="table-user">

                              <div className="table-avatar">
                                {user.name
                                  ?.charAt(
                                    0
                                  )
                                  .toUpperCase()}
                              </div>

                              <strong>
                                {user.name}
                              </strong>

                            </div>
                          </td>

                          <td>
                            {user.email}
                          </td>

                          <td>
                            <span
                              className={`role-badge ${String(
                                user.role ||
                                  ""
                              ).toLowerCase()}`}
                            >
                              {user.role}
                            </span>
                          </td>

                          <td>
                            {user.address ||
                              "—"}
                          </td>

                        </tr>
                      )
                    )
                  )}

                </tbody>

              </table>

            </div>

          </section>
        )}

        {/* =================================================
            STORES
            ================================================= */}

        {activeTab === "stores" && (
          <section className="management-card">

            <div className="management-header">

              <div>
                <h3>
                  Store Management
                </h3>

                <p>
                  Manage all registered stores
                </p>
              </div>

              <button
                type="button"
                className="add-btn"
                onClick={() =>
                  setShowStoreModal(true)
                }
              >
                + Add Store
              </button>

            </div>

            <div className="table-tools">

              <div className="search-box">
                🔍

                <input
                  type="text"
                  placeholder="Search stores..."
                  value={storeSearch}
                  onChange={(event) =>
                    setStoreSearch(
                      event.target.value
                    )
                  }
                />
              </div>

              <span className="result-count">
                {filteredStores.length} stores
              </span>

            </div>

            <div className="table-wrapper">

              <table>

                <thead>
                  <tr>

                    <th>
                      <button
                        type="button"
                        onClick={() =>
                          handleStoreSort(
                            "name"
                          )
                        }
                      >
                        Store Name{" "}
                        {sortIcon(
                          storeSort,
                          "name"
                        )}
                      </button>
                    </th>

                    <th>
                      <button
                        type="button"
                        onClick={() =>
                          handleStoreSort(
                            "email"
                          )
                        }
                      >
                        Email{" "}
                        {sortIcon(
                          storeSort,
                          "email"
                        )}
                      </button>
                    </th>

                    <th>Address</th>

                    <th>
                      <button
                        type="button"
                        onClick={() =>
                          handleStoreSort(
                            "owner"
                          )
                        }
                      >
                        Owner{" "}
                        {sortIcon(
                          storeSort,
                          "owner"
                        )}
                      </button>
                    </th>

                    <th>Rating</th>

                  </tr>
                </thead>

                <tbody>

                  {filteredStores.length ===
                  0 ? (
                    <tr>
                      <td
                        colSpan="5"
                        className="table-empty"
                      >
                        No stores found
                      </td>
                    </tr>
                  ) : (
                    filteredStores.map(
                      (store) => {
                        const storeRatings =
                          ratings.filter(
                            (rating) =>
                              Number(
                                rating.storeId
                              ) ===
                              Number(
                                store.id
                              )
                          );

                        const average =
                          storeRatings.length
                            ? (
                                storeRatings.reduce(
                                  (
                                    total,
                                    rating
                                  ) =>
                                    total +
                                    Number(
                                      rating.value
                                    ),
                                  0
                                ) /
                                storeRatings.length
                              ).toFixed(1)
                            : "0.0";

                        return (
                          <tr key={store.id}>

                            <td>
                              <div className="table-user">

                                <div className="table-avatar store">
                                  🏪
                                </div>

                                <strong>
                                  {store.name}
                                </strong>

                              </div>
                            </td>

                            <td>
                              {store.email ||
                                "—"}
                            </td>

                            <td>
                              {store.address ||
                                "—"}
                            </td>

                            <td>
                              {store.owner
                                ?.name ||
                                "—"}
                            </td>

                            <td>
                              <div className="rating-cell">
                                <span>
                                  ★
                                </span>

                                <strong>
                                  {average}
                                </strong>

                                <small>
                                  (
                                  {
                                    storeRatings.length
                                  }
                                  )
                                </small>
                              </div>
                            </td>

                          </tr>
                        );
                      }
                    )
                  )}

                </tbody>

              </table>

            </div>

          </section>
        )}

      </main>

      {/* =================================================
          ADD USER MODAL
          ================================================= */}

      {showUserModal && (
        <div
          className="modal-overlay"
          onClick={() =>
            setShowUserModal(false)
          }
        >

          <div
            className="admin-modal"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <button
              type="button"
              className="modal-close"
              onClick={() =>
                setShowUserModal(false)
              }
            >
              ×
            </button>

            <h2>Add New User</h2>

            <p>
              Create a normal user or admin
              account.
            </p>

            <form onSubmit={handleAddUser}>

              <label>Name</label>

              <input
                name="name"
                value={userForm.name}
                onChange={handleUserChange}
                placeholder="20–60 characters"
                required
              />

              <label>Email</label>

              <input
                type="email"
                name="email"
                value={userForm.email}
                onChange={handleUserChange}
                placeholder="user@example.com"
                required
              />

              <label>Password</label>

              <input
                type="password"
                name="password"
                value={userForm.password}
                onChange={handleUserChange}
                placeholder="8–16 chars, uppercase + special"
                required
              />

              <label>Address</label>

              <textarea
                name="address"
                value={userForm.address}
                onChange={handleUserChange}
                placeholder="Maximum 400 characters"
                maxLength="400"
              />

              <label>Role</label>

              <select
                name="role"
                value={userForm.role}
                onChange={handleUserChange}
              >
                <option value="USER">
                  Normal User
                </option>

                <option value="ADMIN">
                  Admin
                </option>

                <option value="STORE_OWNER">
                  Store Owner
                </option>
              </select>

              <button
                type="submit"
                className="modal-submit"
              >
                Create User
              </button>

            </form>

          </div>

        </div>
      )}

      {/* =================================================
          ADD STORE MODAL
          ================================================= */}

      {showStoreModal && (
        <div
          className="modal-overlay"
          onClick={() =>
            setShowStoreModal(false)
          }
        >

          <div
            className="admin-modal"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <button
              type="button"
              className="modal-close"
              onClick={() =>
                setShowStoreModal(false)
              }
            >
              ×
            </button>

            <h2>Add New Store</h2>

            <p>
              Register a new store in the
              system.
            </p>

            <form onSubmit={handleAddStore}>

              <label>Store Name</label>

              <input
                name="name"
                value={storeForm.name}
                onChange={handleStoreChange}
                placeholder="Store name"
                required
              />

              <label>Email</label>

              <input
                type="email"
                name="email"
                value={storeForm.email}
                onChange={handleStoreChange}
                placeholder="store@example.com"
              />

              <label>Address</label>

              <textarea
                name="address"
                value={storeForm.address}
                onChange={handleStoreChange}
                placeholder="Maximum 400 characters"
                maxLength="400"
              />

              <label>Store Owner</label>

              <select
                name="ownerId"
                value={storeForm.ownerId}
                onChange={handleStoreChange}
              >
                <option value="">
                  Select owner
                </option>

                {users
                  .filter(
                    (user) =>
                      user.role ===
                      "STORE_OWNER"
                  )
                  .map((owner) => (
                    <option
                      value={owner.id}
                      key={owner.id}
                    >
                      {owner.name}
                    </option>
                  ))}
              </select>

              <button
                type="submit"
                className="modal-submit"
              >
                Create Store
              </button>

            </form>

          </div>

        </div>
      )}

    </div>
  );
}

export default AdminDashboard;