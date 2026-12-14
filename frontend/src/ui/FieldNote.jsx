/**
 * The line under an input: its hint, or its error in the hint's place. Both sit in one grid cell,
 * so the cell keeps the taller one's height and an error never moves what is below it (the hint is
 * hidden, not removed). With no hint, `reserve` keeps one line free for an error.
 */
export const FieldNote = ({ id, hint, error, reserve = false }) => {
  if (!hint && !error && !reserve) return null;
  return (
    <div className="field__note">
      {hint && (
        <p id={error ? undefined : id} className={`text-caption text-muted${error ? " invisible" : ""}`}>{hint}</p>
      )}
      {error && <p id={id} className="field__error">{error}</p>}
    </div>
  );
};
