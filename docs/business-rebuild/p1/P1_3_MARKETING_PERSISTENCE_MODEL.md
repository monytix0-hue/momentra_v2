# P1.3 Marketing Persistence Model

- Separate Moment types: CLIENT_CAMPAIGN vs OWN_BUSINESS_CAMPAIGN
- Operational tables: campaign, activities, creatives, calendar, media_booking, funding receipt, result observations
- Commercial money via **shared** `commercial_document` / `settlement` / `obligation`
- Own Business: reject client invoice & collection
- Attributed sales = observations only (`campaign_result_observation`)
- Incremental vs cumulative modes; unique period overlap prevention
- Media booking / client funding auto-posting **not invented** (ENG-P12-03)
