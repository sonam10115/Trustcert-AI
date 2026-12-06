// Shared feature copy. `icon` refers to a key in components/FeatureIcons.jsx.
// Keeping this in one place means the homepage teaser grid and the full
// /features page never drift out of sync.
export const features = [
    {
        icon: "hash",
        title: "SHA-256 record hashing",
        body: "Every roll number, name, mark and issue date is fingerprinted the moment it's uploaded — one changed digit breaks the hash.",
        detail:
            "Hashing happens at issuance time, before a certificate ever leaves the institution. The hash — not the raw data — is what gets checked on every future verification, so nothing in the original record has to be exposed to prove it hasn't changed.",
    },
    {
        icon: "scan",
        title: "AI-assisted OCR extraction",
        body: "Certificate photos are read field-by-field, with OCR confidence factored straight into the trust score, not hidden away.",
        detail:
            "When there's no QR to scan, the OCR service reads the uploaded image directly — name, roll number, marks, issue date — and reports how confident it is about each field. Low-confidence reads pull the trust score down instead of failing silently.",
    },
    {
        icon: "qr",
        title: "QR-verified issuance",
        body: "Each certificate gets a unique QR encoding its ID, institution ID and hash — printed onto the college's own template, no redesign needed.",
        detail:
            "Institutions don't have to redesign anything. The QR is generated per record and dropped onto whatever certificate template they already use, so the rollout is a print job, not an IT project.",
    },
    {
        icon: "gauge",
        title: "0–100 trust score",
        body: "OCR confidence, image quality, field match and verification history are weighed into a single score anyone can read at a glance.",
        detail:
            "Instead of a bare genuine/tampered flag, verifiers get a number and the reasons behind it — so an HR reviewer without any technical background can still make a confident call.",
    },
    {
        icon: "radar",
        title: "Reuse & anomaly detection",
        body: "The same certificate scanned by many different requesters in a short window is flagged automatically for review.",
        detail:
            "Verification patterns are tracked per certificate. A sudden burst of scans from unrelated requesters is exactly the kind of signal that's easy for a human to miss and easy for the system to catch.",
    },
    {
        icon: "shield",
        title: "Role-based access control",
        body: "Separate institution and admin consoles, scoped permissions and an audit trail — issuance and verification never share the same door.",
        detail:
            "Institutions can only manage their own records. Admins get an oversight view across every registered institution. Verification itself needs no login at all — it's open to anyone with a certificate to check.",
    },
    {
        icon: "upload",
        title: "Bulk issuance from a spreadsheet",
        body: "Upload an entire batch of student records at once and get back a hash and a QR for every row — no manual data entry per certificate.",
        detail:
            "Built for the reality of a college registrar's office: one spreadsheet in, hundreds of hashed, QR-ready certificate records out.",
    },
    {
        icon: "layers",
        title: "Two ways to verify, one result format",
        body: "Scan the QR for an instant lookup, or upload a photo when there's nothing to scan — either path ends in the same clear result.",
        detail:
            "Not every certificate in circulation will have a QR on it yet. The photo-upload path exists so verification isn't blocked on every institution adopting the QR layer on day one.",
    },
];
