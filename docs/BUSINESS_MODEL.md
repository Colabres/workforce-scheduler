# Business model and operational assumptions

The application models a fictional cleaning service business. The following assumptions define the demonstration scope; they are not claims about any real company.

## Service and staffing model

| Topic | Assumption |
| --- | --- |
| Appointments | Customers request appointments lasting 1–3 hours. |
| Working week | Employees normally work five days per week, with individually scheduled days off. |
| Operating days | The business operates seven days per week. |
| Working hours | Standard shifts run from 08:00 to 16:00. |
| Transportation | Every employee has access to a car. |
| Travel time | Travel is included in the allocated appointment duration. No separate travel buffer is added. |
| Service areas | Postal codes define geographical service areas. |
| Daily allocation | Each employee has a primary service area for each working day. |
| Cross-area work | Available employees may accept appointments outside their primary area. |
| Customer familiarity | Previous completed visits indicate familiarity with a customer. |

The 1–3 hour duration describes the customer-facing service model. Some synthetic external-area workload blocks are longer to represent existing commitments. The application does not implement a customer-facing booking system or enforce a universal 1–3 hour duration rule.

## Scheduling rules

An employee must have a scheduled workday, must be available, and must be able to complete the appointment within their working hours without overlapping another assignment. Cross-area appointments are allowed; proximity is a preference, not a hard restriction. Travel feasibility is simplified by the included-travel assumption and is not calculated from road routes.

The manager makes all assignment decisions. Recommendations prioritize availability, then geographical proximity, then customer familiarity. An appointment may remain unassigned while planning is in progress.

## Draft, review and commit

All manager scheduling changes must be saved manually. Assignments, reassignments, unassignments and exception resolutions modify a local draft. The manager may review multiple changes before pressing **Save Schedule**. Discard restores the last saved schedule, and navigation away from an unsaved draft triggers a warning. There is no autosave.

The backend validates and commits the submitted changes and any exception resolution together. Generating a simulated external event and resetting the demo are immediate operations, not draft scheduling changes. A generated rescheduling request also creates its proposed replacement appointment immediately.

## Operational exceptions

| Exception | Required manager action |
| --- | --- |
| Day-off request | Reassign or unassign all affected appointments before approving the request, or decline it. Until approval, the employee remains available. |
| Sick leave | The employee becomes unavailable for new assignments immediately. Reassign or unassign existing appointments before resolving the event. |
| Cancellation | Confirm removal of the affected appointment. Its assigned time becomes free in the draft. |
| Rescheduling | Unassign the original appointment, assign the replacement at another time on the same day, then confirm the replacement. |

Exception resolutions become permanent only after saving. A resolved absence is represented as an absent workday. The demonstration supports one pending operational exception per day.

## Demonstration dataset

The fixed week is 30 November–6 December 2026. The fictional dataset includes 13 employees, recurring customers in postal code 02100 and existing workloads in surrounding areas. The initial schedule deliberately includes unassigned appointments. The dataset is designed to demonstrate manual scheduling and exception handling rather than reproduce a real company's demand distribution.
