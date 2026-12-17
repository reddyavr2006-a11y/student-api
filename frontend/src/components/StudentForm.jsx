import { useState } from 'react';

function initialMarks(student) {
  return student?.marks?.length
    ? student.marks.map(({ subject, score }) => ({ subject, score: String(score) }))
    : [{ subject: '', score: '' }];
}

export default function StudentForm({ student, onCancel, onSave }) {
  const [name, setName] = useState(student?.name || '');
  const [rollNumber, setRollNumber] = useState(student?.rollNumber || '');
  const [email, setEmail] = useState(student?.email || '');
  const [marks, setMarks] = useState(() => initialMarks(student));
  const [isActive, setIsActive] = useState(student?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function updateMark(index, key, value) {
    setMarks((current) => current.map((mark, markIndex) => (
      markIndex === index ? { ...mark, [key]: value } : mark
    )));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');

    const enteredMarks = marks.filter((mark) => mark.subject.trim() || mark.score !== '');
    if (enteredMarks.some((mark) => !mark.subject.trim() || mark.score === '')) {
      setError('Complete both subject and score for each mark, or remove the empty row.');
      return;
    }

    const parsedMarks = enteredMarks.map((mark) => ({
      subject: mark.subject.trim(),
      score: Number(mark.score),
    }));
    if (parsedMarks.some((mark) => !Number.isFinite(mark.score) || mark.score < 0 || mark.score > 100)) {
      setError('Each mark must be a number from 0 to 100.');
      return;
    }

    setBusy(true);
    try {
      const studentData = {
        name: name.trim(),
        rollNumber: rollNumber.trim(),
        email: email.trim(),
        marks: parsedMarks,
        isActive,
      };
      if (student?.enrolledAt) studentData.enrolledAt = student.enrolledAt;
      await onSave(studentData);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel form-panel" aria-labelledby="student-form-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{student ? 'UPDATE RECORD' : 'NEW RECORD'}</p>
          <h2 id="student-form-heading">{student ? 'Edit student' : 'Add a student'}</h2>
        </div>
        <button className="icon-button" onClick={onCancel} type="button" aria-label="Close form">
          x
        </button>
      </div>
      <form className="student-form" onSubmit={submit}>
        <div className="form-grid">
          <label>
            Student name
            <input maxLength={100} onChange={(event) => setName(event.target.value)} required value={name} />
          </label>
          <label>
            Roll number
            <input maxLength={50} onChange={(event) => setRollNumber(event.target.value)} required value={rollNumber} />
          </label>
          <label className="wide-field">
            Email address
            <input onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
          </label>
        </div>

        <fieldset className="marks-fieldset">
          <legend>Marks</legend>
          <div className="mark-rows">
            {marks.map((mark, index) => (
              <div className="mark-row" key={index}>
                <label>
                  Subject
                  <input
                    maxLength={80}
                    onChange={(event) => updateMark(index, 'subject', event.target.value)}
                    value={mark.subject}
                  />
                </label>
                <label>
                  Score
                  <input
                    max={100}
                    min={0}
                    onChange={(event) => updateMark(index, 'score', event.target.value)}
                    type="number"
                    value={mark.score}
                  />
                </label>
                <button
                  aria-label={`Remove mark row ${index + 1}`}
                  className="icon-button remove-mark"
                  disabled={marks.length === 1}
                  onClick={() => setMarks((current) => current.filter((_, markIndex) => markIndex !== index))}
                  type="button"
                >
                  -
                </button>
              </div>
            ))}
          </div>
          <button
            className="text-button add-mark"
            onClick={() => setMarks((current) => [...current, { subject: '', score: '' }])}
            type="button"
          >
            + Add subject
          </button>
        </fieldset>

        <label className="checkbox-field">
          <input checked={isActive} onChange={(event) => setIsActive(event.target.checked)} type="checkbox" />
          Active student
        </label>
        {error && <p className="form-message error-message" role="alert">{error}</p>}
        <div className="form-actions">
          <button className="button secondary-button" disabled={busy} onClick={onCancel} type="button">
            Cancel
          </button>
          <button className="button primary-button" disabled={busy} type="submit">
            {busy ? 'Saving…' : student ? 'Save changes' : 'Add student'}
          </button>
        </div>
      </form>
    </section>
  );
}
