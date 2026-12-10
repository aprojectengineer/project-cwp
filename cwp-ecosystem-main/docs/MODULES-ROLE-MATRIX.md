# Ecosystem modules — role matrix (v8.0, existing roles only)

No new roles were added. Backend-enforced via `requireRole` / ownership checks.

| Action | Seeker/Recruiter | Data Entry | Moderator | Editor | Admin | Chief |
|---|---|---|---|---|---|---|
| **Directory** submit listing (→ pending) | Yes | Yes | Yes | Yes | publishes directly | publishes directly |
| Edit own listing | Yes (re-review) | Yes | Yes | Yes | Any | Any |
| Enquire / review / claim | Yes | Yes | Yes | Yes | Yes | Yes |
| Publish / reject listing, approve claims | No | No | No | No | Yes | Yes |
| Hide listing | No | No | Yes | No | Yes | Yes |
| Set verification level 0-3 | No | No | Yes | Yes | Yes | Yes |
| Moderate reviews | No | No | Yes | No | Yes | Yes |
| **News** write story (→ pending) | No | Yes | No | Yes | publishes directly | publishes directly |
| Edit story | No | Own, unpublished | No | Yes | Yes | Yes |
| Publish / reject | No | No | No | No | Yes | Yes |
| Hide story | No | No | Yes | No | Yes | Yes |
| **Events** submit event (→ pending) | Yes | Yes | Yes | Yes | publishes directly | publishes directly |
| Add exhibitors / speakers / photos | Own events | Own | Own | Own | Any | Any |
| Publish / reject event | No | No | No | No | Yes | Yes |
| Hide event, approve gallery photos | No | No | Yes | No | Yes | Yes |
| Register for free event / save | Yes | Yes | Yes | Yes | Yes | Yes |

Staff queue page `/portal/review`: Moderator, Editor, Admin, Chief.
