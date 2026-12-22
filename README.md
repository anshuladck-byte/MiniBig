# Campus — College-Exclusive Digital Ecosystem
### Phase 1: Premium Frontend UI (Engineering Mini-Project)

A startup-quality, college-exclusive web application connecting engineering students for academic collaboration, peer tutoring, multidisciplinary team formation, sustainable shared commutes, and campus resources.

---

## 🎨 Mandatory Brand Identity & Design System

The application strictly adheres to the following centralized design token system:

| Role | Color | Hex | Primary Usage |
| :--- | :--- | :--- | :--- |
| **Primary Navy** | Deep Navy | `#172B3A` | Sidebar navigation, prominent dark surfaces |
| **Signature Accent** | Forest Green | `#347653` | Primary buttons, active routes, key CTAs, highlights |
| **Typography** | Pitch Black | `#101311` | Headings, strong typography, high-contrast text |
| **Page Canvas** | Warm Cream | `#F5F0E4` | Primary background, spacious breathing room |
| **Surface** | Pure White | `#FFFFFF` | Cards, modals, dialogs, forms |
| **Pastel Accent** | Sage Pastel | `#DDE9D9` | Academic tags, workshop badges, club activity pills |
| **Pastel Accent** | Mist Pastel | `#E2E9E8` | Public notices, technical tags, verification indicators |
| **Pastel Accent** | Sand Pastel | `#EDE4D4` | Service badges, deadlines, subtle borders |

Typography is powered by **Plus Jakarta Sans** for a crisp, confident, modern tech aesthetic.

---

## 🚀 Running the Project

Install Git, Node.js 24, and Python 3.14. After cloning the repository, run these commands from the project folder in Windows PowerShell.

```powershell
npm.cmd ci
py -3.14 -m venv backend/.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\Start-MiniBig.bat
```

If Python 3.14 is available as `python` and the `py` launcher is missing, use `python -m venv backend/.venv`. Open [http://localhost:5173](http://localhost:5173). The backend creates a local SQLite database on first launch. Use `npm.cmd run build` to check the production frontend build.

### Working together

Use the GitHub repository as the shared copy of the code. Pull the latest `master` before starting a task, create a branch for that task, and push your commits to that branch. Open a pull request so your teammate can review the changes before merging them into `master`. Each developer runs MiniBig with a separate local database and email credentials. Use fictional student data in any shared example files.

## Writing services

Open Services to offer journal or assignment writing or request a writer. Offers set a page limit and hours from acceptance. Requests set exact pages and a deadline. Each post takes one reply at a time. Declining or withdrawing a reply reopens the post. Acceptance shares contact details for arranging materials and delivery.

The requester pays the writer directly by UPI. A 2% commission is added once and remitted manually by the writer. The split plan puts any odd paise in the final payment. Both parties must mark the work complete, in either order, before any final payment becomes due. The writer confirms each reported transfer manually.

## Tiffin payments

Sellers supply a UPI ID without a phone number. Existing listings can add one under My listings. Approved buyers scan a locally generated QR or open their UPI app and pay the seller directly. The buyer reports payment under Contact requests. The seller checks the amount and order reference in their bank history before confirming receipt. Refresh Contact requests to see updates.

Only seller confirmation unlocks both phone numbers. MiniBig cannot verify transfers or UPI ownership. The seller receives the full amount and owes the 5% fee manually. For a ₹100 base price the buyer sends ₹105, including ₹5 commission.

## Registration email

Registration requires a six-digit code sent to the student's email address. The code is valid for 10 minutes, and students can request a new code after one minute.

On Windows, configure a local Gmail sender by running the command below. It prompts for the Gmail address and Google App Password. After setup, restart MiniBig with `Start-MiniBig.bat`.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Start-MiniBigBackend.ps1 -ConfigureGmail
```

To configure a sender through environment variables, set these values before running Uvicorn or launching `Start-MiniBig.bat`.

| Variable | Value |
| --- | --- |
| `EMAIL_OTP_SECRET` | A stable secret of at least 32 bytes. Generate one with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. |
| `SMTP_HOST` | Your email provider's SMTP server. |
| `SMTP_PORT` | Defaults to `587` for STARTTLS. Use `465` for implicit TLS. |
| `SMTP_FROM` | An email address authorized by your provider to send mail. |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | The provider's SMTP credentials. Omit both for a relay that accepts your connection without credentials. |

Keep these settings in backend environment variables or your host's secret manager. Restart the backend after changing them.

Set `SECRET_KEY` to a separate, stable random secret when deploying. If it is omitted, the API uses a new signing key at each start and students need to sign in again after a restart.

---

## 📁 Project Architecture

```
MiniBig/
├── index.html                   # HTML entry point with Plus Jakarta Sans font
├── tailwind.config.js           # Centralized color tokens (campus-navy, campus-green, etc.)
├── vite.config.ts               # Vite configuration with path aliases
├── package.json                 # React, TypeScript, Tailwind, Lucide React, React Router
└── src/
    ├── types/
    │   └── index.ts             # TypeScript definitions (Events, Students, Services, Rides, Resources)
    ├── data/
    │   └── sampleData.ts        # Realistic sample campus dataset (clearly labeled demonstration data)
    ├── lib/
    │   └── utils.ts             # Tailwind class merging utility (`cn`)
    ├── components/
    │   ├── common/
    │   │   ├── Badge.tsx        # Brand pastel badge system (sage, mist, sand, navy, green)
    │   │   ├── Button.tsx       # Standardized Campus button variants (primary, secondary, subtle)
    │   │   ├── Card.tsx         # Subtle bordered cards with restrained shadow
    │   │   ├── Modal.tsx        # Accessible dialog system with backdrop and escape handling
    │   │   └── SearchModal.tsx  # Global search across events, students, services, notices
    │   ├── layout/
    │   │   ├── AppLayout.tsx    # Shell with responsive sidebar, top navigation, and drawers
    │   │   ├── Sidebar.tsx      # Collapsible Deep Navy navigation sidebar & user badge
    │   │   ├── TopNav.tsx       # Global search trigger, notification counter, profile menu
    │   │   └── NotificationDrawer.tsx # Functional notifications drawer with read/unread filters
    │   ├── dashboard/
    │   │   ├── WelcomeBanner.tsx        # "Good morning, Anshul" compact hero banner
    │   │   ├── QuickActionsGrid.tsx     # 5 fast pathways (tutor, offer, teammates, rides, events)
    │   │   ├── CampusEventsSection.tsx  # "Happening on campus" event cards
    │   │   ├── AnnouncementsSection.tsx # Notice digest with transparent attribution badges
    │   │   ├── ConnectPeopleSection.tsx # Peer discovery preview cards
    │   │   └── UpcomingDeadlinesSection.tsx # Key deadline reminders with days remaining
    │   ├── events/
    │   │   └── EventDetailModal.tsx     # Event schedule details and RSVP flow
    │   ├── students/
    │   │   └── StudentDetailModal.tsx   # Student portfolio, skills, and collaboration invite form
    │   ├── services/
    │   │   ├── ServiceBookingModal.tsx  # Service inquiry and scheduling dialog
    │   │   └── CreateServiceModal.tsx   # Modal to publish a new peer offering
    │   └── rides/
    │       ├── RideRequestModal.tsx     # Carpool seat request dialog with safety notice
    │       └── CreateRideModal.tsx      # Modal to post a new shared commute route
    ├── pages/
    │   ├── DashboardPage.tsx       # Flagship Main Dashboard screen
    │   ├── CampusFeedPage.tsx      # Searchable events, workshops, and categorized notices
    │   ├── DiscoverStudentsPage.tsx# Peer search, department filters, and team formation board
    │   ├── ServicesPage.tsx        # Student service marketplace with academic integrity policy
    │   ├── RidesPage.tsx           # Campus commute carpool board with privacy protections
    │   ├── ResourcesPage.tsx       # Scholarship guidance, digital library access & academic templates
    │   ├── ProfilePage.tsx         # Student profile with real-time local state editor
    │   └── SettingsPage.tsx        # Privacy toggles, alerts & brand token preview
    ├── App.tsx                     # React Router routes definition
    ├── main.tsx                    # React DOM entry
    └── index.css                   # Tailwind imports & CSS custom properties
```

---

## 🛡️ Academic Integrity & Source Transparency

- **Independent Platform**: Does not imply official college administration integration or institutional authorization.
- **Academic Integrity**: Students should follow course rules for writing assistance, tutoring and review.
- **Privacy First**: Shared rides match general landmarks (metro stations, bus gates) rather than revealing personal residential addresses or streaming live device GPS coordinates.
- **Local State**: Writing jobs and tiffins persist in SQLite. General services use local React state.
