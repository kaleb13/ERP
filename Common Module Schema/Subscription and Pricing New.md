# ERP SaaS Subscription & Pricing Schema (Full Design)

This design supports - Module pricing - Feature pricing - Bundles - Tiered user
pricing - Subscription lifecycle - Invoice + Payment - Discounts - Trials -
Flexible billing cycles

# Pricing Plan

    ### BillingCycle -- Represents possible billing cycle methods in days (Monthly, yearly, quarterly)

    | Column        | Description           |
    | ------------- | --------------------- |
    | id            |                       |
    | name          | monthly / yearly      |
    | description   | cycle details         |
    | days          | number of days        |
    | state         | active / inactive     |

    Example
    | id | name       | days       |
    | -- | ---------- | ---------- |
    | 1  | Monthly    | 30         |
    | 2  | Quarterly  | 120        |
    | 3  | Yearly     | 365        |

    ### PricingCategory: Defines the type/category of billable ERP like modules, features, plans.. products.

    | Column	           | Description           |
    | -------------------- | --------------------- |
    | id	               |
    | code  	           | PLAN, MODULE
    | name	               | Display name
    | description	       | Details
    | state	               | active/inactive

    Example
    | id | code    | name              |
    | -- | ------- | ----------------- |
    | 1  | PLAN    | Plan              |
    | 2  | MODULE  | Module            |
    | 3  | FEATURE | Feature           |
    | 4  | ADDON   | Add-on            |
    | 5  | BUNDLE  | Bundle            |
    | 6  | USAGE   | Usage Metric      |

    ## PricingPlan :  Represents a sellable plan (Basic, Pro, Enterprise, Module, Bundle, Feature, Usage)

    | Column	                   | Description
    | ---------------------------- | -------------- |
    | id	                       | PK
    | code	                       | Unique business code
    | name	                       | Item name
    | description	               | Details
    | billing_cycle_id             | monthly / yearly                     |
    | pricing_category_id	       | FK -> SellableItemType               |
    | base_price                   | Base subscription fee                |
    | is_dependent ??              | Can be subscribed directly or not    |
    | currency_id                  | ETB, USD                             |
    | measurement_id               | Pice, GB                             | null except usage category
    | max_users                    | Included users                       |
    | trial_days                   | Number of free trial days null       | to know trial days for the plan
    | version                      | active version                       |
    | state                        | active / inactive                    |

    Example
    | id | code         | name                 | category | billing_cycle_id | base_price    | max_users    |   trial  | measurement_id   |
    | -- | ------------ | -------------------  | -------  | -------------    | ----------    | ---------    | -------- | ---------------- |
    | 1  | BASIC_PLAN   | Basic ERP            | PLAN     | monthly          | 500           | 5            |  14      |   Pice           |
    | 2  | PRO_PLAN     | Pro ERP              | PLAN     | monthly          | 1500          | 20           |  14      |   Pice           |
    | 3  | Enterprise   | Enterprise           | PLAN     | yearly           | 15000         | unlimited    |  14      |   Pice           |
    | 4  | SALES_MODULE | Sales                | MODULE   | monthly          | 150           | 5            |  14      |   Pice           |
    | 5  | BATCH_TRACK  | Batch Tracking       | FEATURE  | monthly          | 200           | 20           |  14      |   Pice           |
    | 6  | STORAGE_50   | 50GB Storage         | ADDON    | yearly           | 10000         | unlimited    |  14      |   GB             |
    | 7  | Sales&InvBun | Sales&InvBundle      | Bunddle  | yearly           | 100000        | unlimited    |  null    |   Pice           |
    | 8  | Invoice      | Number of Invoice    | USAGE    | yearly           | 5             | unlimited    |  null    |   Pice           |
    | 9  | api_call     | API Calls            | USAGE    | yearly           | 1             | unlimited    |  null    |   Pice           |
    | 10 | storage_gb   | Storage Usage        | USAGE    | yearly           | 10000         | unlimited    |  null    |   GB             |
    | 11 | user_price   | User Pricing         | USAGE    | yearly           | 500           | 10           |  null    |   Pice           |

    ### PricingPlanVersion (History) -- if we want to update the price for our plan we set price to keep safe for the subscribed plan

    | Column	                   | Description
    | ---------------------------- | ----------------------------  |
    | id
    | pricing_plan_id              | the updated plan
    | currency_id                  | ETB, USD                       |
    | measurement_id               | Pice, GB                       | null except usage category
    | max_users                    | Included users                 |
    | version                      |
    | price                        |
    | effective_from               |
    | effective_to                 |


    Example
    | id | plan_id | version           |
    | -- | ------- | ----------------- |
    | 1  | 1       | 1                 |
    | 2  | 2       | 1                 |

    ### PricingPlanLine -- Represents anything that can be sold or billed by plan. one priceing Plan have at lease one row pricing plan line

    | Column           | Description                |
    | -------------    | ---------------------      |
    | id               |                            |
    | plan_id          | Pricing Plan details       |
    | module_id	       | Optional FK
    | feature_id	   | Optional FK null if it is module pricing
    | is_included      | Included or paid add-on       |
    | price            | module price if not included  |
    | state            | active / inactive             |

    Example
    | plan  | module              | feature   | included | price |
    | ----- | ---------           | --------- | -------- | ----- |
    | 1     | Inventory           | null      | false    | 2000  | -- plan
    | 2     | Inventory           | null      | true     | 0     | -- plan
    | 4     | Sales Moudle        | null      | true     | 0     | -- module
    | 5     | Inventory           | batchtra..| true     | 0     | -- feature
    | 7     | Sales               | null      | true     | 0     | -- bundle
    | 7     | Inventory           | null      | true     | 0     |

    ### UsagePricingPlan:
    -- Defines what pricing plan the usage uses
    -- example set user based price if the entity pass their default user count in pricing plan

    | Column                | Description                             |
    | ------------------    | --------------------------------------- |
    | id                    |                                         |
    | plan_id               |
    | billing_cycle_id      |
    | price_per_unit        |
    | free_limit            |  null if thre is no free
    | overage_price         |  after usage limit
    | currency_id           |  ETB, USD
    | min_quantity	        |  min usage count
    | max_quantity	        |  max usage count, nullable
    | state                 |  active / inactive

    Example
    | id | plan_id            | min_quantity | max_quantity  | price | state  |
    | -- | ------------------ | -------      | -------       | ----- | ------ |
    | 1  | 8                  |    1         |    150        | 100   | active |
    | 1  | 8                  |    151       |    2000       | 200   | active |
    | 2  | 9                  |    1         |    1000       | 50    | active |
    | 3  | 10                 |    10        |    15         | 2000  | active |
    | 4  | 11                 |    1         |    5          | 500   | active |

    ## SubscriptionDiscountType : Defines how discounts are calculated.

    | Column           | Description           |
    | -------------    | --------------------- |
    | id	           |
    | code	           | NewYear, Holiday, Module, Feature, PromoCode, LoyalCustomerDiscount
    | name	           | New Year, Holiday, Module, Feature, Promo Code, LoyalCustomerDiscount
    | state	           | active/inactive

    Example
    | id | code       | name                    | state  |
    | -- | ---------- | ---------------------   | ------ |
    | 1  | NewYear    | New Year Discount       | active |
    | 2  | Code       | Promo Code              | active |
    | 3  | Module     | Module Campain Discount | active |
    | 4  | Loyality   | Loyal Customer Discount | active |

    ###  SubscriptionDiscount --- Reusable discounts.

    | Column                | Description               |
    | ------------------    | ------------------        |
    | id                    |                           |
    | name                  | Discount name             |
    | code                  | generated promo code      | nullable if type is not promo code
    | discount_type_id      | NewYear, Promocode        |
    | currency_id           | ETB, USD                  |
    | pricing_plan_id       | Basic, Premium            | nullable, must have a value if both module_id & feature_id is null
    | module_id             | Sales, Inventory          | nullable, must have a value if both pricing_plan_id & feature_id is null
    | feature_id            | ETB, USD                  | nullable, must have a value if both module_id & pricing_plan_id is null
    | type                  | percentage / fixed        |
    | value                 | Discount value            |
    | started_at ??        | Expiry date               |
    | expires_at            | Expiry date               |
    | state                 | active/inactie            |

    ## SubscriptionDiscountHistory ??

    Example
    | id | name     | disc_type_id | type       | value |
    | -- | -------- | ------------ | ---------- | ----- |
    | 1  | New Year | 1            | percentage | 10    |
    | 2  | Promo50  | 2            | fixed      | 50    |
    | 3  | Loyalty  | 4            | percentage | 5     |


    ### TrialSubscription (Tenant Level) : trial subscription, if the trial is expire they couldn't able to login

    | Column                    | Description                  |
    | --------------------      | ---------------------------- |
    | id                        |                              |
    | entity_id                 | Tenant                       |
    | pricing_plan_id           | Selected plan                |
    | start_date                | Trial start                  |
    | end_date                  | Trial expiration - calculated|
    | status                    | active / expired / cancelled |

    Example
    | id | entity | plan       | start_date |   end date  |
    | -- | ------ | ---------- | ------     | ----------- |
    | 1  | 1      | Pro        | date       | date        |
    | 2  | 2      | Basic      | date       | date        |
    | 3  | 3      | Enterprise | date       | date        |

    ### UsageTracking: usage tracking by entity
    | Column                 | Description                             |
    | ------------------     | --------------------------------------- |
    | id                     |
    | entity_id              | entities that use this plan
    | pricing_plan_id        | which plan with type Usage
    | quantity               | number of usage
    | measurement_id         | unit / GB / request
    | start_period           | start period
    | end_period             | end period
    | status_lookup_value_id | pending, paid

    Example
    | id | plan_id            | quantity     | entity    | state  |
    | -- | ------------------ | -------      | -------   | ------ |
    | 1  | 8 Invoice          |    100       |    Qelem  | active |


    ### Subscription (Tenant Level): an entity have one active subsctiption

    | Column                    | Description                  |
    | --------------------      | ---------------------------- |
    | id                        |                              |
    | entity_id                 | Tenant                       |
    | pricing_plan_id           | Selected plan                | - for Default price plan
    | pricing_plan_version_id   | Selected version             | - for Default price plan
    | billing_cycle_id          | monthly/yearly               | - for Default price billin cycle
    | currency_id               | ETB, USD                     | - for Default
    | user_count                | Active users                 | - active user using system
    | start_date                | Start                        | - for Default
    | end_date                  | Expiry                       | - for Default
    | price                     | Final price                  |  - sum of all subscription
    | status                    | active / expired / cancelled |

    Example
    | id | entity | plan       | cycle      |   start date  |
    | -- | ------ | ---------- | ------     | -----------   |
    | 1  | 1      | Pro        | yearly     | date          |
    | 2  | 2      | Basic      | yearly     | date          |
    | 3  | 3      | Enterprise | yearly     | date          |

    ### SubscriptionLine (Tenant Level) entities subsctiption lists

    | Column                    | Description                                                   |
    | --------------------      | --------------------------------------------------------      |
    | id                        |                                                               |
    | subscription_id           | tenant subscription                                           |
    | subsciption_type          | PricingPlanLine, Usage Plan, SubscriptionDiscountHistory ??   |
    | reference_table_id        | reference table id for user, module ..                        |
    | billing_cycle_id          | monthly/yearly                                                | --- nullable for discount
    | currency_id               | ETB, USD                                                      |
    | quantity ??               | 5 API call                                                    | if subsciption_type = usage; else null
    | start_date                | Start                                                         |
    | end_date                  | Expiry                                                        |
    | price                     | Final price                                                   |
    | status                    | active / expired / cancelled                                  |


    ### SubscriptionInvoice --- after entity subscribe what they need, we provide invoice for payment

    | Column                          | Description                          |
    | ---------------------------     | -------------------------------      |
    | id                              |                                      |
    | subscription_id                 | Subscription                         |
    | discount_amount                 | Discount                             |
    | final_amount                    | Payable                              |
    | billing_date                    | Invoice date                         |
    | due_date                        | Payment deadline                     |
    | wht			                  | The Withholding Amount for  Service  |
    | hold                            | VAT 7.5%                             |
    | excise_value                    |	if exise applied                     |
    | total_tax                       |	(VAT15%, VAT0, VATEX) + excise_value |
    | pre_tax_amount                  |	 (quantity * unitPrice) - discount   |
    | total_amount                    |	 (quantity * unitPrice)              |
    | taxable_amount_vat              |	 (taxable_amount_ext - discount)     |
    | pre_tax_amount_with_discount    |	 (pre_tax_amount + discount)         |
    | post_tax_price                  |	 (pre_tax_amount + total_tax)        |
    | status                          | pending, paid, overdue               |

    Example
    | id | sub | total | discount | final | status  |
    | -- | --- | ----- | -------- | ----- | ------- |
    | 1  | 1   | 100   | 10       | 90    | paid    |
    | 2  | 2   | 300   | 0        | 300   | pending |
    | 3  | 3   | 500   | 50       | 450   | overdue |

    ### SubscriptionInvoiceLine --- possible subscripiton lists for an entity

    | Column                          | Description                          |
    | ---------------------------     | ----------------------------------   |
    | id                              |                                      |
    | invoice_id                      | Invoice                              |
    | subscription_line_id            | ID of item                           |
    | quantity                        | Count                                |
    | unit_price                      | Price                                |
    | total                           | Line total                           |
    | wht			                  | The Withholding Amount for  Service  |
    | hold                            | VAT 7.5%                             |
    | excise_value                    |	if exise applied                     |
    | total_tax                       |	(VAT15%, VAT0, VATEX) + excise_value |
    | pre_tax_amount                  |	 (quantity * unitPrice) - discount   |
    | total_amount                    |	 (quantity * unitPrice)              |
    | taxable_amount_vat              |	 (taxable_amount_ext - discount)     |
    | pre_tax_amount_with_discount    |	 (pre_tax_amount + discount)         |
    | post_tax_price                  |	 (pre_tax_amount + total_tax)        |
    | status                          | pending, paid, overdue               |

    Example
    | id | invoice    | desc           | qty | price | total |
    | -- | -------    | -------------- | --- | ----- | ----- |
    | 1  | 1          | 5 users        | 5   | 5     | 25    |
    | 2  | 1          | Inventory      | 1   | 10    | 10    |
    | 3  | 1          | Batch Tracking | 1   | 5     | 5     |

    ### SubscriptionPayment

    | Column          | Description        |
    | --------------- | ------------------ |
    | id              |                    |
    | invoice_id      | Invoice            |
    | amount          | Paid amount        |
    | payment_method  | card, cash, bank   |
    | transaction_ref | External reference |
    | payment_date    | Date               |
    | status          | success, failed    |

    Example
    | id | invoice | amount | method | status  |
    | -- | ------- | ------ | ------ | ------- |
    | 1  | 1       | 90     | card   | success |
    | 2  | 2       | 100    | bank   | failed  |
    | 3  | 3       | 450    | cash   | success |
