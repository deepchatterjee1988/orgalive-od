# HSO Management System - Requirements & Architecture

## Original Problem Statement
Build a role-based Health Screening Officer (HSO) management application for India with:
- User Roles: HSO, POD, Supervisor, Manager/Admin
- Authentication: Username/Password with JWT
- Features: Daily attendance, Health Survey, Daily Booking, Point calculation (hidden from HSO/POD)
- Dashboards for each role with role-based access control
- Mobile-friendly, clean UI with green healthcare theme

## User Choices
- Authentication: Username/Password with JWT (no OTP)
- Theme: Healthcare Green
- Hierarchy: 4 HSO → 1 POD, 5 POD → 1 Supervisor
- Monthly Targets: HSO=20, POD=80, Supervisor=400 points
- Point System: Survey=5, Booking=3, Sample Collected=5, Report Ready=7

## Architecture

### Backend (FastAPI + MongoDB)
- **server.py**: Main FastAPI application with all routes
- **Authentication**: JWT-based with role-based access control
- **Collections**: users, surveys, bookings, attendance, points, offers, training_videos, performers

### Frontend (React + TailwindCSS)
- **Pages**: Login, HSODashboard, PODDashboard, SupervisorDashboard, ManagerDashboard
- **Features**: SurveyForm, BookingForm, MySurveys, MyBookings, UserManagement, Reports
- **New Pages**: OffersPage, TrainingPage, PerformersPage
- **Components**: Layout, StatCard, Shadcn UI components

### API Endpoints
| Endpoint | Method | Access |
|----------|--------|--------|
| /api/auth/login | POST | Public |
| /api/auth/register | POST | Public |
| /api/auth/me | GET | Authenticated |
| /api/surveys | GET, POST | HSO, POD, Supervisor, Manager |
| /api/bookings | GET, POST, PATCH | HSO, POD, Supervisor, Manager |
| /api/attendance | GET | All authenticated |
| /api/pod/team-points | GET | POD only |
| /api/points/summary | GET | Supervisor, Manager only |
| /api/dashboard/stats | GET | All authenticated |
| /api/users | GET | POD, Supervisor, Manager |
| /api/users/assign | POST | Supervisor, Manager |
| /api/offers | GET, POST, DELETE | Manager creates, all view |
| /api/training-videos | GET, POST, DELETE | Manager creates, all view |
| /api/performers | GET, POST, DELETE | Manager creates, all view |
| /api/performers/top | GET | Manager only |
| /api/reports/export | GET | Supervisor, Manager |

## Completed Features

### Phase 1 (Core)
- ✅ User authentication with JWT
- ✅ Role-based dashboards (HSO, POD, Supervisor, Manager)
- ✅ Health Survey forms with auto-attendance marking
- ✅ Daily Booking management with status tracking
- ✅ Points calculation (hidden from HSO)
- ✅ User management and hierarchy assignment
- ✅ CSV export for reports

### Phase 2 (Enhanced)
- ✅ POD visibility rules (sees only assigned HSOs)
- ✅ POD Dashboard with daily/monthly points per HSO
- ✅ Offers/Announcements module (Manager creates, all view)
- ✅ Training Videos page (Manager adds, all view)
- ✅ Performer of the Month (Manual & auto-selection)
- ✅ Points hidden from HSO and POD (only aggregates)

## Demo Users
| Role | Username | Password |
|------|----------|----------|
| Manager | manager1 | manager123 |
| Supervisor | supervisor1 | super123 |
| POD | pod1 | pod123 |
| HSO | hso1 | hso123 |

## Next Action Items
1. Add more HSOs and PODs for testing hierarchy
2. Implement date range filters on dashboards
3. Add notification system for new announcements
4. Implement attendance history view
5. Add profile settings and password change
6. Mobile app optimization (PWA support)
7. Excel export in addition to CSV
8. Dashboard analytics with trends over time
