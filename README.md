# TraceScale

A local-first React + TypeScript app for calibrated screen-to-paper tracing.

## Run locally
1. Install Node.js 20+.
2. In this folder run `npm install`.
3. Run `npm run dev`.
4. Open the local URL shown by Vite on your tablet/phone.

To create a production build: `npm run build`.

## Calibration
The ruler calibration uses a user-entered CSS-pixel measurement for a known physical square. On the calibration screen, adjust the displayed-size value until the square measures exactly the selected millimetres on the physical tablet. Save calibration, then verify it again before tracing. Recalibrate after rotation, browser chrome changes, display scaling changes, or viewport changes.

## Important accuracy note
A browser cannot guarantee physical millimetres across all Android devices and browser configurations. TraceScale uses your measured calibration as its reference, but the user must verify the on-screen reference square and a printed test before relying on dimensions. Print PDFs at **Actual size / 100%**, not Fit to page.

## Current implementation notes
- Image upload for JPEG, PNG and WebP; brightness, contrast and 90-degree rotation.
- Standard A-series and custom paper sizes; portrait/landscape.
- Ruler calibration, resize invalidation, tile indexing and navigation.
- Full-screen tile view, optional grid, PDF and ZIP export.
- No account or remote upload. (This starter currently keeps state in the active browser session; persistent project saving is not yet implemented.)

The tile generator partitions the selected paper into equal tile rectangles sized to fit the calibrated viewport. The overlap value currently influences tile-count planning but is not yet applied as duplicated edge content; do not use overlap-dependent joining as a precision feature yet. For production engineering use, add a dedicated crop editor (drag handles), persistent IndexedDB project storage, calibration profiles per orientation, true overlap duplication, and device/browser-specific automated print validation. Browser viewport changes invalidate calibration.
