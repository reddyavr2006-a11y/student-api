function formatMarks(marks) {
  if (!marks?.length) return 'No marks';
  return marks.map(({ subject, score }) => `${subject}: ${score}`).join(', ');
}

export default function StudentTable({ students, authenticated, onDelete, onEdit }) {
  if (students.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-icon" aria-hidden="true" />
        <h3>No students found</h3>
        <p>Try another search or add a new student record.</p>
      </div>
    );
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Roll number</th>
            <th>Email</th>
            <th>Marks</th>
            <th>Status</th>
            {authenticated && <th className="actions-heading">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student._id}>
              <td className="student-name-cell">{student.name}</td>
              <td>{student.rollNumber}</td>
              <td>{student.email}</td>
              <td className="marks-cell">{formatMarks(student.marks)}</td>
              <td>
                <span className={`status-badge ${student.isActive ? 'active' : 'inactive'}`}>
                  {student.isActive ? 'Active' : 'Inactive'}
                </span>
              </td>
              {authenticated && (
                <td className="action-cell">
                  <button className="row-action" onClick={() => onEdit(student)} type="button">
                    Edit
                  </button>
                  <button className="row-action delete-action" onClick={() => onDelete(student)} type="button">
                    Delete
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
