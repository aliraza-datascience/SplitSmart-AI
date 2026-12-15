# SplitSmart AI — Item-Wise Restaurant Bill Splitter

A responsive full-stack project using HTML, CSS, JavaScript, Node.js, Express and MongoDB. It supports receipt image OCR in the browser, editable receipt items, friends, shared dishes, proportional tax/tip/service charges, bill history and WhatsApp sharing.

## Features

- Modern responsive dashboard
- Receipt image upload and browser-side OCR with Tesseract.js
- OCR item-name/price extraction with manual correction
- Friends list and multi-person assignment for shared items
- Quantity-aware item subtotals
- Proportional allocation of tax, tip and service charge
- Live per-person totals
- Express REST API and Mongoose data model
- Saved bill history, delete and WhatsApp summary sharing
- Temporary in-memory demo mode when MongoDB is not configured

## Requirements

- Node.js 18 or newer
- npm
- MongoDB local installation or a MongoDB Atlas connection (optional for trying demo mode)

## Run it in VS Code / Windows

1. Extract the ZIP file.
2. Open the `SplitSmartAI` folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Install dependencies:

   ```bash
   npm install
   ```

5. Optional but recommended: copy `.env.example` to `.env`, then set `MONGODB_URI` to your local MongoDB URL or Atlas connection string.

   Example for local MongoDB:

   ```env
   PORT=3000
   MONGODB_URI=mongodb://127.0.0.1:27017/splitsmart
   ```

   If you skip `.env`, the app uses temporary in-memory demo storage. Bills will disappear when the server restarts.

6. Start the app:

   ```bash
   npm start
   ```

7. Open **http://localhost:3000** in your browser. Keep the terminal running while you use it.

For automatic server restarts while developing, run `npm run dev`.

## How to use

1. Click **Create a bill**.
2. Upload a clear, well-lit receipt image (JPG, PNG or WEBP) and click **Scan receipt with OCR**.
3. Review and correct every extracted name and price. OCR is imperfect, so verify the receipt carefully.
4. Add each friend.
5. For each item, select one or more friends. On desktop, hold Ctrl (Windows/Linux) or Command (Mac) to select multiple people in a multi-select field. A shared item is divided equally among its selected people.
6. Enter the receipt's tax, tip and service charge.
7. Review the live totals and click **Save bill & summary**.
8. Use **Share on WhatsApp** to send the breakdown.

## Calculation rules

- Line subtotal = item price × quantity.
- If an item is assigned to multiple people, its line subtotal is split equally among those assigned friends.
- Tax, tip and service charge are allocated in proportion to each person's assigned item subtotal.
- The displayed grand total is the item subtotal plus tax, tip and service charge.
- Every item must be assigned before saving.

The app assumes prices entered are per-unit prices. If a receipt line already shows a line total rather than a unit price, keep quantity at 1.

## API

- `GET /api/health` — server and database status
- `GET /api/bills` — list saved bills
- `POST /api/bills` — save a calculated bill
- `DELETE /api/bills/:id` — delete a saved bill

## Project structure

```text
SplitSmartAI/
├── models/
│   └── Bill.js
├── public/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── server.js
```

## Notes and next improvements

- OCR runs in the browser through Tesseract.js loaded from a CDN, so internet access is needed for the library. The app does not send the receipt image to the Express server.
- OCR parsing is intentionally editable and should not be treated as a guaranteed accurate invoice parser.
- For a production deployment, add authentication, input validation/rate limiting, private receipt storage if needed, stronger logging, and a proper deployment setup.
- MongoDB mode requires a reachable MongoDB server and a valid connection string.
