import { useEffect, useState } from 'react';
import AuthPanel from './components/AuthPanel.jsx';
import Pagination from './components/Pagination.jsx';
import StudentForm from './components/StudentForm.jsx';
import StudentTable from './components/StudentTable.jsx';
import {
  apiRequest,
  clearSession,
  restoreSession,
} from './services/api.js';

const pageSize = 10;

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionChecking, setSessionChecking] = useState(true);
  const [students, setStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('enrolledAt');
  const [order, setOrder] = useState('desc');
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingStudent, setEditingStudent] = useState(null);
  const [showStudentForm, setShowStudentForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const onExpired = () => {
      setAuthenticated(false);
      setShowStudentForm(false);
      setEditingStudent(null);
      setNotice('Your session expired. Sign in again to manage records.');
    };

    window.addEventListener('student-api:auth-expired', onExpired);
    restoreSession()
      .then((restored) => {
        if (active) setAuthenticated(restored);
      })
      .catch((error) => {
        if (active) setNotice(error.message);
      })
      .finally(() => {
        if (active) setSessionChecking(false);
      });

    return () => {
      active = false;
      window.removeEventListener('student-api:auth-expired', onExpired);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
      sort,
      order,
    });
    if (search) params.set('search', search);

    setLoading(true);
    setListError('');
    apiRequest(`/api/students?${params.toString()}`)
      .then((result) => {
        if (!active) return;
        setStudents(result.data);
        setTotal(result.total);
        setTotalPages(result.totalPages);
      })
      .catch((error) => {
        if (active) setListError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, search, sort, order, refreshKey]);

  function handleAuthenticated() {
    setAuthenticated(true);
    setNotice('Signed in. You can now manage student records.');
  }

  function handleLogout() {
    clearSession();
    setAuthenticated(false);
    setShowStudentForm(false);
    setEditingStudent(null);
    setNotice('You have signed out.');
  }

  function startCreate() {
    setEditingStudent(null);
    setShowStudentForm(true);
    setNotice('');
  }

  function startEdit(student) {
    setEditingStudent(student);
    setShowStudentForm(true);
    setNotice('');
  }

  async function saveStudent(studentData) {
    const path = editingStudent
      ? `/api/students/${encodeURIComponent(editingStudent._id)}`
      : '/api/students';
    await apiRequest(path, {
      method: editingStudent ? 'PUT' : 'POST',
      body: JSON.stringify(studentData),
    });
    setShowStudentForm(false);
    setEditingStudent(null);
    setNotice(editingStudent ? 'Student record updated.' : 'Student record added.');
    setRefreshKey((current) => current + 1);
  }

  async function deleteStudent(student) {
    if (!window.confirm(`Delete ${student.name}'s record? This cannot be undone.`)) return;
    setNotice('');
    try {
      await apiRequest(`/api/students/${encodeURIComponent(student._id)}`, { method: 'DELETE' });
      setNotice('Student record deleted.');
      if (students.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setRefreshKey((current) => current + 1);
      }
    } catch (error) {
      setListError(error.message);
    }
  }

  function applySearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  const pageHeading = search ? `Results for "${search}"` : 'Student directory';

  return (
    <div className="app-shell">
      <header className="topbar">
        <a aria-label="Student Management home" className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>Student<span className="brand-light">Desk</span></span>
        </a>
        <div className="topbar-actions">
          <span className="connection-indicator">
            <span className="connection-dot" />
            Student records
          </span>
          {authenticated && (
            <button className="button secondary-button compact-button" onClick={handleLogout} type="button">
              Sign out
            </button>
          )}
        </div>
      </header>

      <main className="page-content">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">BASDLI507 · STUDENT MANAGEMENT</p>
            <h1>Good records. Better outcomes.</h1>
            <p className="page-subtitle">A clear, dependable place to manage student information.</p>
          </div>
          <div className="record-count-card">
            <span className="count-label">TOTAL RECORDS</span>
            <strong>{total}</strong>
            <span className="count-caption">in the directory</span>
          </div>
        </section>

        {notice && <p className="notice-banner" role="status">{notice}</p>}

        <div className="content-grid">
          <section className="directory-column">
            <div className="panel directory-panel">
              <div className="directory-heading">
                <div>
                  <p className="eyebrow">RECORDS</p>
                  <h2>{pageHeading}</h2>
                </div>
                {authenticated && (
                  <button className="button primary-button" onClick={startCreate} type="button">
                    <span aria-hidden="true">+</span> Add student
                  </button>
                )}
              </div>

              <form className="directory-tools" onSubmit={applySearch}>
                <label className="search-control">
                  <span className="visually-hidden">Search by name, email or roll number</span>
                  <span className="search-icon" aria-hidden="true" />
                  <input
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Search name, email or roll number"
                    value={searchInput}
                  />
                </label>
                <button className="button secondary-button" type="submit">Search</button>
                <label className="sort-control">
                  <span className="visually-hidden">Sort students by</span>
                  <select
                    onChange={(event) => {
                      setSort(event.target.value);
                      setPage(1);
                    }}
                    value={sort}
                  >
                    <option value="enrolledAt">Recently enrolled</option>
                    <option value="name">Name</option>
                    <option value="rollNumber">Roll number</option>
                    <option value="email">Email</option>
                    <option value="isActive">Status</option>
                    <option value="marks">Marks</option>
                  </select>
                </label>
                <button
                  aria-label={`Switch to ${order === 'asc' ? 'descending' : 'ascending'} order`}
                  className="button secondary-button order-button"
                  onClick={() => {
                    setOrder((current) => current === 'asc' ? 'desc' : 'asc');
                    setPage(1);
                  }}
                  type="button"
                >
                  {order === 'asc' ? 'ASC' : 'DESC'}
                </button>
              </form>

              {listError && <p className="form-message error-message page-error" role="alert">{listError}</p>}

              {loading ? (
                <div className="loading-state" role="status">
                  <span className="spinner" />
                  Loading student records...
                </div>
              ) : listError ? (
                <div className="empty-state">
                  <h3>Records could not be loaded</h3>
                  <p>Check that the backend is running, then try again.</p>
                </div>
              ) : (
                <StudentTable
                  authenticated={authenticated}
                  onDelete={deleteStudent}
                  onEdit={startEdit}
                  students={students}
                />
              )}

              <Pagination
                onPageChange={setPage}
                page={page}
                total={total}
                totalPages={totalPages}
              />
            </div>
          </section>

          <aside className="sidebar">
            {showStudentForm && authenticated ? (
              <StudentForm
                key={editingStudent?._id || 'new-student'}
                onCancel={() => {
                  setShowStudentForm(false);
                  setEditingStudent(null);
                }}
                onSave={saveStudent}
                student={editingStudent}
              />
            ) : !authenticated && !sessionChecking ? (
              <AuthPanel onAuthenticated={handleAuthenticated} />
            ) : authenticated ? (
              <section className="panel access-panel">
                <span className="access-icon" aria-hidden="true">✓</span>
                <p className="eyebrow">ACCESS ENABLED</p>
                <h2>You’re signed in</h2>
                <p className="muted">You can add, edit, and remove student records.</p>
                <button className="button primary-button full-button" onClick={startCreate} type="button">
                  Add a student
                </button>
              </section>
            ) : (
              <section className="panel auth-loading" aria-label="Restoring session">
                <span className="spinner" />
              </section>
            )}
            <p className="sidebar-note">Student records are available to view. Sign in is required to make changes.</p>
          </aside>
        </div>
      </main>
      <footer className="site-footer">
        <span>StudentDesk</span>
        <span>Student Management API / BASDLI507</span>
      </footer>
    </div>
  );
}
