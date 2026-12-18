# Test Report - Todo List REST API v1 (remaining five tests)
Branch: feature/t5-delete-hardening | Executed: 2026-12-18T19:25:39.099681+05:30
Commit: 21ad0ddc8398b0f68740111c4f760093274820ee

## Summary
Total: 5 | ✅ Passed: 5 | ❌ Failed: 0 | ⚠️ Inconclusive: 0

Scope: TEST 17, 18, 6A, 6B, 6C per handoff. The other 16 cases were executed by the previous runner and are not claimed as observations here.
Plan: unchanged corrected attachment tUX5RAzE1MakM8WWgL3hp, confirmed by TestWriter in channel message #127. Node v24.14.0; npm install succeeded (136 packages, 0 vulnerabilities). Fresh DATA_FILE and npm start per case. Curl --path-as-is preserves the traversal path; -i captures full headers. The plan describes these five requests without literal curl commands; exact executed commands follow.

## Results

### TEST 17 — Security payloads treated as plain data
Status: PASS
Expected: Both POSTs: HTTP 201, JSON todos retaining exact titles. GET: HTTP 200 with both exact created objects; server remains running.
Startup output:
```text
> todo-api@0.1.0 start
> node src/server.js

Todo API listening on port 3000 (data file: C:\Users\mohan\AppData\Local\Temp\testrunner-qa-fixvtl31\17.json)
```
Command: `curl.exe -sS -i --path-as-is -X POST http://localhost:3000/todos -H "Content-Type: application/json" --data {\"title\":\"<script>alert(1)</script>\"}`
Actual (curl exit 0):
```text
HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8
Content-Length: 133
ETag: W/"85-RlFit5uvZ/OEocdye4MHjPpE/Z8"
Date: Fri, 18 Dec 2026 13:55:33 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"3f7480d3-ad0e-40f3-9511-04e21553422e","title":"<script>alert(1)</script>","done":false,"createdAt":"2026-12-18T13:55:33.612Z"}
```
Command: `curl.exe -sS -i --path-as-is -X POST http://localhost:3000/todos -H "Content-Type: application/json" --data "{\"title\":\"'; DROP TABLE users; --\"}"`
Actual (curl exit 0):
```text
HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8
Content-Length: 131
ETag: W/"83-XNhVmKMJ5aU3EcK5Lnu9JzfDC/s"
Date: Fri, 18 Dec 2026 13:55:33 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"46c376de-a501-4288-b862-a32d860a79cd","title":"'; DROP TABLE users; --","done":false,"createdAt":"2026-12-18T13:55:33.654Z"}
```
Command: `curl.exe -sS -i --path-as-is -X GET http://localhost:3000/todos`
Actual (curl exit 0):
```text
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 267
ETag: W/"10b-TSCfbFmC9Dh6s1UtSeOl2WkyUIA"
Date: Fri, 18 Dec 2026 13:55:33 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"id":"3f7480d3-ad0e-40f3-9511-04e21553422e","title":"<script>alert(1)</script>","done":false,"createdAt":"2026-12-18T13:55:33.612Z"},{"id":"46c376de-a501-4288-b862-a32d860a79cd","title":"'; DROP TABLE users; --","done":false,"createdAt":"2026-12-18T13:55:33.654Z"}]
```

### TEST 18 — Path-like id and invalid id patterns return 404
Status: PASS
Expected: All three requests: HTTP 404, error.code NOT_FOUND. Supplemental GET: HTTP 200 and []; server remains running.
Startup output:
```text
> todo-api@0.1.0 start
> node src/server.js

Todo API listening on port 3000 (data file: C:\Users\mohan\AppData\Local\Temp\testrunner-qa-fixvtl31\18.json)
```
Command: `curl.exe -sS -i --path-as-is -X GET http://localhost:3000/todos/../../etc/passwd`
Actual (curl exit 0):
```text
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8
Content-Length: 86
ETag: W/"56-LAMUPss95UCRduZkGVZn6detJW0"
Date: Fri, 18 Dec 2026 13:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":{"code":"NOT_FOUND","message":"Route GET /todos/../../etc/passwd not found"}}
```
Command: `curl.exe -sS -i --path-as-is -X PATCH http://localhost:3000/todos/not-a-uuid -H "Content-Type: application/json" --data {\"done\":true}`
Actual (curl exit 0):
```text
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8
Content-Length: 68
ETag: W/"44-7GLbtJ0I5+bTqkgK7+fZx2e2Zug"
Date: Fri, 18 Dec 2026 13:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":{"code":"NOT_FOUND","message":"Todo not-a-uuid not found"}}
```
Command: `curl.exe -sS -i --path-as-is -X DELETE http://localhost:3000/todos/not-a-uuid`
Actual (curl exit 0):
```text
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8
Content-Length: 68
ETag: W/"44-7GLbtJ0I5+bTqkgK7+fZx2e2Zug"
Date: Fri, 18 Dec 2026 13:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":{"code":"NOT_FOUND","message":"Todo not-a-uuid not found"}}
```
Command: `curl.exe -sS -i --path-as-is -X GET http://localhost:3000/todos`
Actual (curl exit 0):
```text
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 2
ETag: W/"2-l9Fw4VUO7kr8CvBlt4zaMCqXZ0w"
Date: Fri, 18 Dec 2026 13:55:35 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[]
```

### TEST 6A — Missing title field is rejected
Status: PASS
Expected: POST: HTTP 400, error.code VALIDATION_ERROR. GET: HTTP 200 and [].
Startup output:
```text
> todo-api@0.1.0 start
> node src/server.js

Todo API listening on port 3000 (data file: C:\Users\mohan\AppData\Local\Temp\testrunner-qa-fixvtl31\6A.json)
```
Command: `curl.exe -sS -i --path-as-is -X POST http://localhost:3000/todos -H "Content-Type: application/json" --data {}`
Actual (curl exit 0):
```text
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8
Content-Length: 71
ETag: W/"47-tE+Rla2dqFd5iJztdg9wTWqI7Y8"
Date: Fri, 18 Dec 2026 13:55:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":{"code":"VALIDATION_ERROR","message":"\"title\" is required"}}
```
Command: `curl.exe -sS -i --path-as-is -X GET http://localhost:3000/todos`
Actual (curl exit 0):
```text
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 2
ETag: W/"2-l9Fw4VUO7kr8CvBlt4zaMCqXZ0w"
Date: Fri, 18 Dec 2026 13:55:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[]
```

### TEST 6B — POST array body is rejected
Status: PASS
Expected: POST: HTTP 400, error.code VALIDATION_ERROR. GET: HTTP 200 and [].
Startup output:
```text
> todo-api@0.1.0 start
> node src/server.js

Todo API listening on port 3000 (data file: C:\Users\mohan\AppData\Local\Temp\testrunner-qa-fixvtl31\6B.json)
```
Command: `curl.exe -sS -i --path-as-is -X POST http://localhost:3000/todos -H "Content-Type: application/json" --data []`
Actual (curl exit 0):
```text
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8
Content-Length: 84
ETag: W/"54-0nYmLJ9bvdbpPUVmp7gbJyjIMKQ"
Date: Fri, 18 Dec 2026 13:55:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":{"code":"VALIDATION_ERROR","message":"Request body must be a JSON object"}}
```
Command: `curl.exe -sS -i --path-as-is -X GET http://localhost:3000/todos`
Actual (curl exit 0):
```text
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 2
ETag: W/"2-l9Fw4VUO7kr8CvBlt4zaMCqXZ0w"
Date: Fri, 18 Dec 2026 13:55:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[]
```

### TEST 6C — POST accepts done=true
Status: PASS
Expected: POST: HTTP 201, done=true. GET: HTTP 200 containing the same todo with done=true.
Startup output:
```text
> todo-api@0.1.0 start
> node src/server.js

Todo API listening on port 3000 (data file: C:\Users\mohan\AppData\Local\Temp\testrunner-qa-fixvtl31\6C.json)
```
Command: `curl.exe -sS -i --path-as-is -X POST http://localhost:3000/todos -H "Content-Type: application/json" --data {\"title\":\"x\",\"done\":true}`
Actual (curl exit 0):
```text
HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8
Content-Length: 108
ETag: W/"6c-gpe/Uy1kS66hQnd3kxci3tzDeeQ"
Date: Fri, 18 Dec 2026 13:55:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"37c3b32c-e1ec-4c2e-991c-f345f7505459","title":"x","done":true,"createdAt":"2026-12-18T13:55:38.836Z"}
```
Command: `curl.exe -sS -i --path-as-is -X GET http://localhost:3000/todos`
Actual (curl exit 0):
```text
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 110
ETag: W/"6e-p5I8JFATJz4comiX5jDFYiK6vYA"
Date: Fri, 18 Dec 2026 13:55:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"id":"37c3b32c-e1ec-4c2e-991c-f345f7505459","title":"x","done":true,"createdAt":"2026-12-18T13:55:38.836Z"}]
```
