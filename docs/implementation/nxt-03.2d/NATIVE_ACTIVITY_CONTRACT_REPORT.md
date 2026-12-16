# NATIVE_ACTIVITY_CONTRACT_REPORT

**Package:** NXT-03.2D  
**Native trees:** `Mobile apps/APK_NXT`, `Mobile apps/Momentra_next`  
**Native source edits:** none  
**Android rebuild:** not required  
**iOS Mac device verification:** NOT_EXECUTED

## GET mapping

Both Personal V4.5 clients already parse the corrected GET DTO:

| Client | Load | Parse |
|---|---|---|
| Android | `PersonalRepository.load` L76–127, activity job L95, parse L111 | `parseActivity` L409–424 uses `recentActivityId` |
| iOS | `PersonalRepository.load(forceReload:)` L62–121, activity L71, parse L97 | `parseActivity` L313–330 uses `recentActivityId` |

Android API: `PersonalApi.kt` L21 `@GET("v1/personal/activity")`.  
iOS: `GET v1/personal/activity?limit=100`.

DTO fields used: `recentActivityId`, `activityCode`, `title`, `occurredAt`, `activityPayload`. Amount display reads payload `amount`.

## Filters and Week window

Date/domain/kind filters are client-side because GET accepts `momentId`, `cursor`, and `limit` only.

| Filter | Android | iOS |
|---|---|---|
| Date match | `PersonalActivityFilters.kt` L117–126 | `PersonalActivityFilters.swift` L61–78 |
| Week | `today-6` through `today`, inclusive | same rolling seven-day window |
| Month / Year | calendar month / calendar year | same |

Week remains a rolling seven-day `occurredAt` window. Month and Year remain calendar windows.

## Refresh after confirmed writes

Android `PersonalHost.finish` L215–224 calls `refresh()`, which reloads `repo.load()` after `PersonalWriteResult.Confirmed`.  
iOS `PersonalHost.finish` L539–548 calls `await repo.reload()` after `.confirmed`.

Supported Personal commands persist Activity in the command transaction. GET can return those rows immediately after a confirmed write. Async worker verification is not required for the client to see command-side Activity.

This package does not add a pending-refresh UI for unprocessed worker Activity, because the approved architecture does not make the worker the Activity writer.

## Mapping verdict

Native mapping already matches the GET contract. No native source or config change was required. Android was not rebuilt. iOS Mac remains NOT_EXECUTED.

## Personal V4.5 composition

Activity composition stays in the existing Personal hosts: repository load, client filters, and confirmed-write refresh. No native Activity fabrication was added.
