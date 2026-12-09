
# BDE Route Planner

A personal business visit and route planning app for BDE field work.

## Features

- Import Excel workbooks.
- Import businesses from all worksheets.
- Organise businesses by area.
- Select your starting point.
- Generate an optimised visit route.
- View numbered stops on a map.
- Manually rearrange route stops.
- Record visit results.
- Maintain visit history.
- View dashboard and reports.
- Export CSV reports.
- Create and restore JSON backups.
- Basic offline app-shell caching.

## Project Files

Keep all files in the repository root:

- index.html
- style.css
- database.js
- route.js
- app.js
- manifest.webmanifest
- sw.js
- README.md

## GitHub Pages Setup

1. Open your GitHub repository.
2. Upload all project files to the root folder.
3. Open Settings.
4. Select Pages.
5. Choose Deploy from a branch.
6. Select the main branch and root folder.
7. Save and wait for deployment.

Website:

https://chandegaraharsh464-ui.github.io/BDE/

## Demo Login

Username: admin

Password: admin123

Change or replace demo authentication before using this app for real business data.

## Default Planning Settings

- Start time: 11:00 AM
- Working duration: 8 hours
- Visit duration: 45 minutes
- Default city: Surat
- Route preference: Balanced

## Excel Import

The app reads Excel workbooks and attempts to detect column headings.

Expected columns:

- Name
- Address
- Contact Number
- Google Rating
- Reviews
- Hours
- Google Maps Link

Keep the business name and address columns clear for better importing and location matching.

## Important Limitations

This version uses browser local storage.

- Data is stored in the current browser and device.
- There is no cloud database or multi-device sync.
- JSON backup is available; download backups regularly.
- Basic offline access covers the app shell only.
- Maps and online geocoding need internet access.
- Public routing and geocoding services have usage limits.
- Live traffic is not included.
- WhatsApp reminders and push notifications are not implemented.
- APK packaging is not included yet.

## Security

The demo login is not secure authentication. Do not store confidential business or customer information in this version.

## Testing Checklist

- [ ] Website opens without a 404 error.
- [ ] All project files are in the repository root.
- [ ] Demo login works.
- [ ] Dashboard opens.
- [ ] Excel workbook imports successfully.
- [ ] All worksheets are imported.
- [ ] Business names and addresses appear correctly.
- [ ] Start point can be selected.
- [ ] Route is generated.
- [ ] Map displays route stops.
- [ ] Manual stop rearrangement works.
- [ ] Visit history saves.
- [ ] CSV export works.
- [ ] JSON backup and restore work.
- [ ] Basic app shell opens offline after first online visit.
