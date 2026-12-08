# BDE Route Planner

A personal Business Development Executive (BDE) route planning and business visit management application.

## Features

### Dashboard
- Total businesses
- Completed visits
- Follow-up businesses
- Onboarded businesses
- Daily visit progress

### Business Management
- Add new businesses
- Edit business information
- Delete business records
- Salon, Spa and Clinic categories
- Contact details
- City and area management
- Business priority
- Visit status
- Follow-up dates
- Visit notes

### Import and Export
- Import Excel files
- Import CSV files
- Export business database
- Duplicate detection

### Route Planner
- Business location mapping
- City and area filtering
- Suggested visit sequence
- Distance estimation
- Google Maps navigation links

### Schedule
- Daily visit schedule
- Custom working hours
- Custom visit duration
- Visit completion tracking

### Reports
- Total businesses
- Completed visits
- Pending visits
- Onboarded businesses
- CSV export

## Technology

- HTML5
- CSS3
- JavaScript
- Leaflet
- OpenStreetMap
- LocalStorage
- SheetJS

## Installation

1. Download or clone this repository.
2. Open the project folder.
3. Open `index.html` in a modern browser.
4. Start adding businesses.

Internet access is needed for the external map, Excel library and map tiles.

## GitHub Deployment

1. Create a GitHub repository named `bde-route-planner`.
2. Upload all six project files.
3. Open the repository Settings.
4. Select Pages.
5. Choose Deploy from a branch.
6. Select the `main` branch and `/root` folder.
7. Save the settings.

## Netlify Deployment

1. Log in to Netlify.
2. Select Add new project.
3. Choose Import an existing project.
4. Connect your GitHub account.
5. Select `bde-route-planner`.
6. Keep the build command empty.
7. Set the publish directory to `.`.
8. Deploy the project.

## Data Storage

This starter version stores data in the browser's LocalStorage.

- Data stays in the browser where it was entered.
- Clearing browser data may erase records.
- Export CSV backups regularly.
- Data is not automatically synchronised across devices.

## Route Accuracy

The initial route planner uses geographic straight-line distances to suggest a stop sequence.

It does not calculate:
- Actual road distance
- Live traffic
- Accurate driving time
- Turn-by-turn route optimisation

These features require a road-routing service.

## Future Development

- User authentication
- Cloud database
- Cross-device synchronisation
- Road-based route optimisation
- Automatic address verification
- Daily and weekly planning
- Travel-time calculations
- Expense tracking
- PDF reports
- Backup management

## Project

BDE Route Planner

Version: 1.0.0

Personal BDE productivity project.
