# Emirates Quest — Al Dhafra

A community commerce and discovery platform connecting visitors with Al Dhafra’s farmers, local producers, businesses, hosts and cultural experiences.

Built by **Team Ezin**, Emirates Quest aims to turn seasonal visits into lasting relationships and year-round opportunities for the region.

## Purpose

- Help local producers reach customers beyond the festival season.
- Connect visitors with products, places, events and experiences across Al Dhafra.
- Support advance harvest orders and local service bookings.
- Give residents opportunities to guide, host, create and sell.
- Preserve connections between visitors and the communities they discover.

## Visitor Experience

### Local Marketplace

Browse and search products, agricultural produce and upcoming harvest offers. Add products to a basket, place orders and review order history.

Checkout includes server-side price validation, stock checks and protection against duplicate order submissions.

### Stays, Experiences and Services

Discover farm stays, guided visits, hospitality and local services. Make date-based bookings with availability and capacity checks.

### Events and Cultural Stories

Explore events, heritage content and local stories. Browser speech playback provides an additional way to experience published content.

### Regional Discovery

View places on a map and create an itinerary using a rule-based journey planner.

### Tourism Passport

Collect digital passport stamps through the QR-code workflow. Passport records persist across sessions, with duplicate-stamp protection.

### Continued Engagement

Follow producers, manage preferences, revisit previous orders and participate in community volunteer activities.

## Producer Workspace

Farmers, local businesses, hosts and event organisers can:

- Create and edit product, harvest, experience and event listings.
- Define prices, stock, availability and booking capacity.
- Submit listings for administrator review.
- Manage incoming orders and fulfilment status.
- Review bookings.
- Record plot dimensions, crop information and photographs.
- Explore water, labour and yield estimates using entered assumptions.
- Create harvest offers and review value-added product ideas.
- Maintain care records and submit financing enquiries.

Planning estimates support discussion and require validation against local conditions.

## Administration

The administration interface supports:

- Reviewing and publishing seller listings.
- Managing place and cultural content.
- Reviewing feedback and community participation records.
- Reviewing financing enquiries.
- Exporting application records as JSON.

## Architecture

React frontend → Cloudflare Worker API → Cloudflare D1 database

### Frontend

A React and Vite web application provides visitor, producer and administrator interfaces.

English and Arabic navigation and right-to-left layout are included. Detailed content and guidance are primarily in English.

### Backend

The Cloudflare Worker handles authentication, permissions, listing review, checkout, bookings and record management.

### Storage

Cloudflare D1 stores application records as a versioned JSON document, with separate user and session tables.

Version checks protect concurrent updates to stock and booking capacity. JSON export supports review and portability.

## Core Workflows

### Product Orders

Browse → Add to basket → Checkout → Seller fulfilment → Order tracking

### Bookings

Select an offer → Choose a date → Check capacity → Confirm booking → Review or cancel

### Listing Publication

Create listing → Submit for review → Administrator approval → Public discovery

## Access and Data Protection

- Password hashing and expiring sessions.
- Role-based access for visitors, producers and administrators.
- Server-side validation of prices, quantities and availability.
- Restricted frontend origins.
- Filtered access to orders and private records.
- Consent preferences for continued engagement.

## Integration Status

Payment gateways, courier GPS tracking, BLE presence verification and financing-provider connections require external integrations.

Financing enquiries do not constitute funding approval. Care records do not provide disease diagnosis or medication selection. The current client is a web application; native Flutter applications are outside this release.

## Team

**Team Ezin**

- Ajmal Chengannakunnan
- Sibitha Marakkar Ajmal
- Adhil Sha Akbar

## License

MIT License. See `LICENSE`.