# Beyond Marks Labs retest

**122 passed out of 122 executed** on 5 December 2026 against application release `4c6b839`. The original 100 cases retained their names, conditions and expected outcomes. The previous result was 95 passed and five failed. Twenty-two cases are new.

| Original case | Change verified |
|---|---|
| LAB-032 | Identical booking retries return the original rental. A different configuration under the same request ID returns HTTP 409. Editing the selection in the browser starts a new request ID. |
| LAB-053 | Stale recovery markers stay until Azure confirms resources have been released. Fresh markers retain the creation grace period. Deletion uses the marker version to protect a newer write. |
| LAB-090 | Resume disables at the deadline while the paused page is open. The existing backend expiry check is still enforced. |
| LAB-097 | A successful status poll clears the polling error and preserves a separate action error. |
| LAB-099 | A full region disables Start, including when availability changes with checkout open. A positive slot count re-enables an otherwise eligible booking. |

## Coverage

- 72 backend cases exercised the actual billing, capacity and worker code on synthetic records with simulated Azure and storage responses. These ran locally and on the GCP QA VM.
- 48 cases exercised the deployed UI or live read-only endpoints. Four used guest access or real API reads. The other 44 used Chromium and controlled account, rental and availability responses.
- Two additional live checks used an isolated student booking through APIM and an Azure network security group with a recovery marker and no wallet. The booking was ended during provisioning. The orphan check exercised the production timer and its actual grace period.
- The run did not test every Azure region, a full VM orphan deletion, or a new SSH session. Older already-closed rentals without a preserved key or booking signature can return a conflict on ambiguous retries.
- [Backend runner](backend.mjs) and [results](backend-results.json). [Browser runner](browser.py) and [results](browser-results.json). [Live booking runner](booking.py) and [Azure cleanup observations](azure-canary.tsv).

## All cases

| ID | Area | Scenario | Expected | Observed | Prior | Retest |
|---|---|---|---|---|---|---|
| LAB-001 | Pricing / wallet | Basic / 64 GB / 15 min | Hold 90 credits once | 90 held; retry left balance 4910 | PASS | PASS |
| LAB-002 | Pricing / wallet | Basic / 64 GB / 30 min | Hold 180 credits once | 180 held; retry left balance 4820 | PASS | PASS |
| LAB-003 | Pricing / wallet | Basic / 64 GB / 60 min | Hold 360 credits once | 360 held; retry left balance 4640 | PASS | PASS |
| LAB-004 | Pricing / wallet | Basic / 128 GB / 15 min | Hold 105 credits once | 105 held; retry left balance 4895 | PASS | PASS |
| LAB-005 | Pricing / wallet | Basic / 128 GB / 30 min | Hold 210 credits once | 210 held; retry left balance 4790 | PASS | PASS |
| LAB-006 | Pricing / wallet | Basic / 128 GB / 60 min | Hold 420 credits once | 420 held; retry left balance 4580 | PASS | PASS |
| LAB-007 | Pricing / wallet | Basic / 256 GB / 15 min | Hold 135 credits once | 135 held; retry left balance 4865 | PASS | PASS |
| LAB-008 | Pricing / wallet | Basic / 256 GB / 30 min | Hold 270 credits once | 270 held; retry left balance 4730 | PASS | PASS |
| LAB-009 | Pricing / wallet | Basic / 256 GB / 60 min | Hold 540 credits once | 540 held; retry left balance 4460 | PASS | PASS |
| LAB-010 | Pricing / wallet | Standard / 64 GB / 15 min | Hold 210 credits once | 210 held; retry left balance 4790 | PASS | PASS |
| LAB-011 | Pricing / wallet | Standard / 64 GB / 30 min | Hold 420 credits once | 420 held; retry left balance 4580 | PASS | PASS |
| LAB-012 | Pricing / wallet | Standard / 64 GB / 60 min | Hold 840 credits once | 840 held; retry left balance 4160 | PASS | PASS |
| LAB-013 | Pricing / wallet | Standard / 128 GB / 15 min | Hold 225 credits once | 225 held; retry left balance 4775 | PASS | PASS |
| LAB-014 | Pricing / wallet | Standard / 128 GB / 30 min | Hold 450 credits once | 450 held; retry left balance 4550 | PASS | PASS |
| LAB-015 | Pricing / wallet | Standard / 128 GB / 60 min | Hold 900 credits once | 900 held; retry left balance 4100 | PASS | PASS |
| LAB-016 | Pricing / wallet | Standard / 256 GB / 15 min | Hold 255 credits once | 255 held; retry left balance 4745 | PASS | PASS |
| LAB-017 | Pricing / wallet | Standard / 256 GB / 30 min | Hold 510 credits once | 510 held; retry left balance 4490 | PASS | PASS |
| LAB-018 | Pricing / wallet | Standard / 256 GB / 60 min | Hold 1020 credits once | 1020 held; retry left balance 3980 | PASS | PASS |
| LAB-019 | Pricing / wallet | Performance / 64 GB / 15 min | Hold 450 credits once | 450 held; retry left balance 4550 | PASS | PASS |
| LAB-020 | Pricing / wallet | Performance / 64 GB / 30 min | Hold 900 credits once | 900 held; retry left balance 4100 | PASS | PASS |
| LAB-021 | Pricing / wallet | Performance / 64 GB / 60 min | Hold 1800 credits once | 1800 held; retry left balance 3200 | PASS | PASS |
| LAB-022 | Pricing / wallet | Performance / 128 GB / 15 min | Hold 465 credits once | 465 held; retry left balance 4535 | PASS | PASS |
| LAB-023 | Pricing / wallet | Performance / 128 GB / 30 min | Hold 930 credits once | 930 held; retry left balance 4070 | PASS | PASS |
| LAB-024 | Pricing / wallet | Performance / 128 GB / 60 min | Hold 1860 credits once | 1860 held; retry left balance 3140 | PASS | PASS |
| LAB-025 | Pricing / wallet | Performance / 256 GB / 15 min | Hold 495 credits once | 495 held; retry left balance 4505 | PASS | PASS |
| LAB-026 | Pricing / wallet | Performance / 256 GB / 30 min | Hold 990 credits once | 990 held; retry left balance 4010 | PASS | PASS |
| LAB-027 | Pricing / wallet | Performance / 256 GB / 60 min | Hold 1980 credits once | 1980 held; retry left balance 3020 | PASS | PASS |
| LAB-028 | Reservation | One credit short | 402 and unchanged wallet | Rejected with 402 | PASS | PASS |
| LAB-029 | Reservation | Exactly enough credits | Reservation succeeds with zero balance | Balance 0 | PASS | PASS |
| LAB-030 | Reservation | Student awaiting spending approval | 403 | Rejected with 403 | PASS | PASS |
| LAB-031 | Reservation | Second active booking | 409 | Rejected with 409 | PASS | PASS |
| LAB-032 | Reservation | Retry ID reused after changing SSD | Conflict for a different booking on the same ID | Rejected with 409 | FAIL | PASS |
| LAB-033 | Lifecycle | Pause during provisioning | 409 | Rejected with 409 | PASS | PASS |
| LAB-034 | Lifecycle | Resume exactly at expiry | 409 | Rejected with 409 | PASS | PASS |
| LAB-035 | Lifecycle | End already closed rental | 409 | Rejected with 409 | PASS | PASS |
| LAB-036 | Settlement | Release after 0 ms | Final charge 0 credits | 0 charged, 5000 remaining | PASS | PASS |
| LAB-037 | Settlement | Release after 1 ms | Final charge 6 credits | 6 charged, 4994 remaining | PASS | PASS |
| LAB-038 | Settlement | Release after 59999 ms | Final charge 6 credits | 6 charged, 4994 remaining | PASS | PASS |
| LAB-039 | Settlement | Release after 60000 ms | Final charge 6 credits | 6 charged, 4994 remaining | PASS | PASS |
| LAB-040 | Settlement | Release after 60001 ms | Final charge 12 credits | 12 charged, 4988 remaining | PASS | PASS |
| LAB-041 | Settlement | Release after 899999 ms | Final charge 90 credits | 90 charged, 4910 remaining | PASS | PASS |
| LAB-042 | Settlement | Release after 900000 ms | Final charge 90 credits | 90 charged, 4910 remaining | PASS | PASS |
| LAB-043 | Settlement | Release after 945000 ms | Final charge 90 credits | 90 charged, 4910 remaining | PASS | PASS |
| LAB-044 | Settlement | Paused for rest of term | Only pre-pause time billed | 6 charged | PASS | PASS |
| LAB-045 | Settlement | Retry settlement after closure | Single usage entry and refund | 1 entry; 5000 available | PASS | PASS |
| LAB-046 | Settlement | Usage straddles pause and resume | Round combined running time once | 40s total; 6 charged | PASS | PASS |
| LAB-047 | Settlement | Hold uses allowance and permanent balance | Restore unused credit to original sources | 94 balance including 34 allowance | PASS | PASS |
| LAB-048 | Capacity | Regional counter cores = 1 | Available slots 0 | Slots 0 | PASS | PASS |
| LAB-049 | Capacity | Regional counter standardbasv2family = 3 | Available slots 1 | Slots 1 | PASS | PASS |
| LAB-050 | Capacity | Regional counter virtualmachines = 0 | Available slots 0 | Slots 0 | PASS | PASS |
| LAB-051 | Capacity | Regional counter standardssddiskcount = null | Available slots null | Slots null | PASS | PASS |
| LAB-052 | Worker / simulated Azure | New queue item | One Azure deployment request | State queued; ARM calls [["GET","deploy"],["PUT","deploy"]]; balance 4910 | PASS | PASS |
| LAB-053 | Worker / simulated Azure | Wallet record gone while a VM still exists | Retain a cleanup marker or release its resources | State ready; ARM calls []; balance 4910 | FAIL | PASS |
| LAB-054 | Worker / simulated Azure | Azure allocation failure | Enter cleanup | State ending; ARM calls [["GET","deploy"]]; balance 4910 | PASS | PASS |
| LAB-055 | Worker / simulated Azure | Provisioning exceeds 15 minutes | Enter cleanup without further provisioning | State ending; ARM calls []; balance 4910 | PASS | PASS |
| LAB-056 | Worker / simulated Azure | Paused rental expires offline | Enter cleanup | State ending; ARM calls []; balance 4910 | PASS | PASS |
| LAB-057 | Worker / simulated Azure | Cleanup incomplete | Keep hold until released | State ending; ARM calls []; balance 4910 | PASS | PASS |
| LAB-058 | Worker / simulated Azure | Cleanup succeeds | Close and refund unused hold | State closed; ARM calls []; balance 5000 | PASS | PASS |
| LAB-059 | Worker / simulated Azure | Azure confirms deallocation | Show paused | State paused; ARM calls [["GET","vm"]]; balance 4910 | PASS | PASS |
| LAB-060 | Worker / simulated Azure | Resume deallocated computer | Request Azure start | State resuming; ARM calls [["GET","vm"],["POST","vm"]]; balance 4910 | PASS | PASS |
| LAB-061 | Live guest | Signed-out wallet links to sign-in | /?signin=1 | /?signin=1 | PASS | PASS |
| LAB-062 | Live guest | Guest can review a quote and gets sign-in action | /?signin=1 | /?signin=1 | PASS | PASS |
| LAB-063 | Live API | Read rental without signing in | 401 | 401 | PASS | PASS |
| LAB-064 | Live API | Central India availability returns three numeric quotas | True | True | PASS | PASS |
| LAB-065 | Quote | Signed-in wallet shows available funds | True | True | PASS | PASS |
| LAB-066 | Quote | Default Basic 30-minute reservation | 180 credits | 180 credits | PASS | PASS |
| LAB-067 | Quote | Base disk has no upgrade fee | 1 | 1 | PASS | PASS |
| LAB-068 | Quote | Standard quote uses 14 credits per minute | 420 credits | 420 credits | PASS | PASS |
| LAB-069 | Quote | Start is disabled when quote exceeds balance | True | True | PASS | PASS |
| LAB-070 | Quote | Standard with largest SSD for 15 minutes | 255 credits | 255 credits | PASS | PASS |
| LAB-071 | Quote | Empty SSH key fails required field validation | False | False | PASS | PASS |
| LAB-072 | Quote | Invalid key stays local | 0 | 0 | PASS | PASS |
| LAB-073 | Confirmation | Pause computer opens a modal | True | True | PASS | PASS |
| LAB-074 | Confirmation | Pause computer explains the consequence | True | True | PASS | PASS |
| LAB-075 | Confirmation | Pause computer starts with safe keyboard focus | Cancel | Cancel | PASS | PASS |
| LAB-076 | Confirmation | Pause computer Escape dismisses without a request | [0, 0] | [0, 0] | PASS | PASS |
| LAB-077 | Confirmation | Pause computer Cancel restores focus without a request | [0, True] | [0, True] | PASS | PASS |
| LAB-078 | Confirmation | Pause computer confirms exactly one action | [{'action': 'pause', 'id': 'fixture'}] | [{'action': 'pause', 'id': 'fixture'}] | PASS | PASS |
| LAB-079 | Confirmation | End rental opens a modal | True | True | PASS | PASS |
| LAB-080 | Confirmation | End rental explains the consequence | True | True | PASS | PASS |
| LAB-081 | Confirmation | End rental starts with safe keyboard focus | Cancel | Cancel | PASS | PASS |
| LAB-082 | Confirmation | End rental Escape dismisses without a request | [0, 0] | [0, 0] | PASS | PASS |
| LAB-083 | Confirmation | End rental Cancel restores focus without a request | [0, True] | [0, True] | PASS | PASS |
| LAB-084 | Confirmation | End rental confirms exactly one action | [{'action': 'end', 'id': 'fixture'}] | [{'action': 'end', 'id': 'fixture'}] | PASS | PASS |
| LAB-085 | Countdown | Paused timer at phone width fits card | True | True | PASS | PASS |
| LAB-086 | Countdown | Time keeps counting down through pause | True | True | PASS | PASS |
| LAB-087 | Countdown | Reduced motion disables flip animation | none | none | PASS | PASS |
| LAB-088 | Lifecycle UI | Paused state offers resume | True | True | PASS | PASS |
| LAB-089 | Expiry | Expired countdown clamps to zero | ['00', '00'] | ['00', '00'] | PASS | PASS |
| LAB-090 | Expiry | Resume unavailable after the displayed deadline | True | True | FAIL | PASS |
| LAB-091 | Lifecycle UI | Preparing a computer does not show a ready countdown | 0 | 0 | PASS | PASS |
| LAB-092 | Lifecycle UI | Preparing rental can be cancelled | True | True | PASS | PASS |
| LAB-093 | Lifecycle UI | Ending hides action triggers | 0 | 0 | PASS | PASS |
| LAB-094 | Lifecycle UI | Closed receipt shows settled credits | True | True | PASS | PASS |
| LAB-095 | Recovery | Failed pause explains the error and permits retry | ['Rental update temporarily unavailable.', True] | ['Rental update temporarily unavailable.', True] | PASS | PASS |
| LAB-096 | Recovery | First rental read fails; next poll recovers | True | True | PASS | PASS |
| LAB-097 | Recovery | Recovered status clears the old service alert | 0 | 0 | FAIL | PASS |
| LAB-098 | Capacity UI | No quota shows waiting status | Waiting for capacity | Waiting for capacity | PASS | PASS |
| LAB-099 | Capacity UI | Start unavailable while region shows zero slots | True | True | FAIL | PASS |
| LAB-100 | Regions | Unmatched region search gives an empty state | True | True | PASS | PASS |
| LAB-101 | Replay regression | Changed plan with same request ID | 409; original hold and selection preserved | Rejected with 409; wallet unchanged | New | PASS |
| LAB-102 | Replay regression | Changed minutes with same request ID | 409; original hold and selection preserved | Rejected with 409; wallet unchanged | New | PASS |
| LAB-103 | Replay regression | Changed region with same request ID | 409; original hold and selection preserved | Rejected with 409; wallet unchanged | New | PASS |
| LAB-104 | Replay regression | Changed key with same request ID | 409; original hold and selection preserved | Rejected with 409; wallet unchanged | New | PASS |
| LAB-105 | Replay regression | Changed previous with same request ID | 409; original hold and selection preserved | Rejected with 409; wallet unchanged | New | PASS |
| LAB-106 | Replay regression | Duplicate request after keys are removed at settlement | Replay without rebooking | Same closed receipt | New | PASS |
| LAB-107 | Replay regression | Edited booking after settlement | 409 | Rejected with 409 | New | PASS |
| LAB-108 | Replay regression | Active rental created before change | Same request replays; edited choice conflicts | Rejected with 409 | New | PASS |
| LAB-109 | Worker / simulated Azure | Orphan with cleanup in progress | Keep marker until cleanup succeeds | State ready; ARM calls []; balance 4910 | New | PASS |
| LAB-110 | Worker / simulated Azure | Orphan with completed cleanup | Release resources and delete matching marker | State ready; ARM calls []; balance 4910 | New | PASS |
| LAB-111 | Worker / simulated Azure | Fresh marker predates booking | Do not release during creation grace period | State ready; ARM calls []; balance 4910 | New | PASS |
| LAB-112 | Worker / simulated Azure | Old marker alongside replacement rental | Clear only old resources; keep current rental ready | State ready; ARM calls []; balance 4910 | New | PASS |
| LAB-113 | Expiry regression | Deadline passes with paused card still open | True | True | New | PASS |
| LAB-114 | Capacity regression | Unknown quota prevents booking | True | True | New | PASS |
| LAB-115 | Capacity regression | Capacity returns with review open | True | True | New | PASS |
| LAB-116 | Capacity regression | Region fills while review is open | False | False | New | PASS |
| LAB-117 | Capacity regression | Form submission while capacity is zero | 0 | 0 | New | PASS |
| LAB-118 | Recovery regression | Successful poll preserves a failed action message | True | True | New | PASS |
| LAB-119 | Replay regression | Retry the same selection after a network error | True | True | New | PASS |
| LAB-120 | Replay regression | Edit storage after error and retry | True | True | New | PASS |
| LAB-121 | Live APIM | Disposable student retries booking, changes disk, then releases | One hold; changed disk conflicts; final wallet reconciles | One 90-credit hold; changed SSD returned 409; 0 charged and balance restored to 500. | New | PASS |
| LAB-122 | Live Azure timer | Expired recovery marker with missing wallet and an existing rental network resource | Timer removes the isolated Azure NSG and retires its marker | NSG and marker initially present. Both absent at 2026-12-05T08:32:36.5039741Z. No manual deletion. | New | PASS |
