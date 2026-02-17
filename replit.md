# FCA Simulator - Formal Concept Analysis Tool

## Overview
An interactive web application for Formal Concept Analysis (FCA). Users can create, edit, and analyze formal contexts with concept lattice visualization.

## Recent Changes
- 2026-02-17: Added bilingual insights/recommendations system (Thai/English) for implication rule interpretation
- 2026-02-17: Added Green Consumption Behavior 2024 sample dataset (100 users, 14 attributes)
- 2026-02-17: Added implication rules computation and display with search/filter on analysis page
- 2026-02-17: Added range-based (binning) scaling for numeric attributes with many unique values
- 2026-02-17: Auto-detect numeric attrs >10 unique values, default to range scaling
- 2026-02-17: Increased JSON body limit to 10MB for large datasets
- 2026-02-17: Added Excel/CSV import with multivalue data support
- 2026-02-17: Added conceptual scaling (nominal, ordinal, dichotomic, interordinal, range)
- 2026-02-17: Optimized FCA algorithm (Next Closure) for large datasets (up to 2000 concepts)
- 2026-02-17: Initial project setup with dashboard, matrix editor, and lattice visualization

## Project Architecture
- **Frontend**: React + Vite + TailwindCSS + Shadcn UI
- **Backend**: Express.js + Drizzle ORM + PostgreSQL
- **Routing**: wouter (frontend), Express routes (backend)
- **State**: TanStack React Query
- **Visualization**: vis-network for Hasse diagram

### Key Files
- `shared/schema.ts` - Data models (contexts, multivalue data, scaling)
- `shared/routes.ts` - API contract definitions
- `server/routes.ts` - Express API endpoints including file upload
- `client/src/lib/fca-algorithms.ts` - FCA computation (Next Closure algorithm)
- `client/src/components/excel-import-dialog.tsx` - Excel import wizard
- `client/src/components/matrix-editor.tsx` - Binary matrix editor
- `client/src/components/ui/lattice-graph.tsx` - Lattice visualization
- `client/src/lib/implication-interpreter.ts` - Bilingual insight generator from implications
- `server/data/Green_Consumption_Behavior_2024.csv` - Sample dataset

### API Endpoints
- `GET /api/contexts` - List all contexts
- `GET /api/contexts/:id` - Get single context
- `POST /api/contexts` - Create context
- `PUT /api/contexts/:id` - Update context
- `DELETE /api/contexts/:id` - Delete context
- `POST /api/contexts/upload` - Upload Excel/CSV file (multipart/form-data)
- `POST /api/contexts/scale` - Apply conceptual scaling and create context

### Database
- PostgreSQL with single `contexts` table
- `data` column: binary context (objects, attributes, boolean matrix)
- `multivalue_data` column: original multivalue data before scaling

## User Preferences
- Language: Thai (UI communication)
