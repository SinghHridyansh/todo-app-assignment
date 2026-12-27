# To-Do

Needs Node 20+ and MongoDB.

    cp .env.example .env
    npm install
    npm run dev      # http://localhost:5173

Production (behind an HTTPS proxy): set APP_ORIGIN to the public URL, then
`npm run build && NODE_ENV=production npm start` (one origin serves UI and API).

API (/api/v1): POST auth/register|login {email,password}, GET auth/me, POST auth/logout,
GET tasks?from&to&q&page&limit, POST tasks, GET|PATCH|DELETE tasks/:id, GET health.
Mutations need an Origin header equal to APP_ORIGIN.
# todo-app-assignment
