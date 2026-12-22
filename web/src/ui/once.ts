/** once takes a double click as one click: on a control that opens and closes the same thing, the second half would undo
 * the first. */
export const once =
  <E extends MouseEvent>(act: (e: E) => void) =>
  (e: E) => {
    if (e.detail < 2) act(e);
  };
