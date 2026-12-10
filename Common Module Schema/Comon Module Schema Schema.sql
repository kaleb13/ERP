#1. Setting and Configration 

	##1.1 Custom Field Engine

		### CustomFieldGroup -- central registry of “who supports custom fields” -- change name from model list to customfieldGroup
			- id
			- code                       -- location, product, order
			- uuid                       -- new -- external reference (URLs / API)
			- model                      -- product, party, order, locationType
			- model_class                -- new -- App\Models\... fully-qualified Eloquent class
			- target_model                -- if it is null the custom field values is the model it slef , if it is not null the fields is for this target model
			- target_model_class         -- new -- App\Models\... fully-qualified Eloquent class
			- record_id                  -- nullable if it is not for spesfic records
			- is_system                  -- new -- TRUE = platform-managed, FALSE = tenant-created
			- entity_id                  --  null if it is tenant spesfic..
			- status_lookup_value_id     -- pending ... if it has entity_id
			- state

		### CustomField --- Defines metadata for dynamic fields.
			- id 
			- uuid — Unique identifier
			- custom_field_group_id  --Model (location Type, product, party, order)
			- name_key — System key (temperature, loyalty_level)
			- label — Display name ---jsonb like Tempreture, Loyalty Level
			- language_supported --- boolean default false, in order to accept transaltion values when we fill form 
			- data_type — string, number, boolean, date, array, select, multiselect, json
			- is_required — Field is mandatory
			- default_value — Default value (nullable)
			- option_source_type
			- option_source_config
			- validation_rule — Validation logic { min: 1, between: [1,2] } [Rule::min(1), Rule::between([1,2])]
			- format -- jsonb
			- order                 -- new -- INT -- order within group
			- ui_component — input, select, toggle, date, radio, che..., textarea
			- entity_id —  null if it is tenant spesfic..
			- status_lookup_value_id — pending ... if it has entity_id
			- is_system                  -- new -- BOOLEAN -- TRUE = platform-managed
			- state — system state

		### CustomFieldOption --- Defines selectable values for fields of type "select" and "multiselect".
			- id 
			- uuid                       -- new -- external reference (URLs / API)
			- custom_field_id — FK to CustomField
			- key — Stored value (gold, silver)
			- label — Display label -- jsonb
			- value JSONB - GIN INDEX    --- nullabe but if the source type is static we need values for that option 
			- icon_id                    -- new -- FK Icon nullable
			- color                      -- new -- TEXT nullable -- UI hex
			- order                      --  Ordering
			- is_default                 -- new -- BOOLEAN -- pre-selected when form opens
			- entity_id                  -- new -- FK Entity nullable -- tenant-private option override
			- state                      -- new -- active / inactive


		### CustomFieldValue --- Stores actual values for entities.
			- id 
			- uuid                       -- new -- external reference (URLs / API)
			- custom_field_id — FK to CustomField
			- model_id    — the model that triger the fields, index
			- target_model_id - the actual model that holds the values for the fields, index
			- recored_id — Record ID, index
			- value JSONB - GIN INDEX
			- state     -- new -- active / inactive (soft-disable without delete)

	##1.2  Lookup Tables --- A lookup table is a small, static (or rarely changing) table that stores predefined values used by other tables.
		
		### LookupType --- Defines the category (like PosType, OrderStatus, etc.)
			- id                                                     
			- code                              -- Unique system code (OrderStatusType, ItemType)              
			- name                              -- Human readable name                                         
			- desctiption                       -- Human readable descritption                                 
			- applies_to_model                  -- JSON array of allowed entities (order, product, stock, etc.)                      
			- is_system                         -- TRUE = core system lookup (cannot delete)                   
			- entity_id                         -- Optional: tenant/entity-specific                            
			- status_lookup_value_id            -- pending                                                     
			- state                            -- active/inactive  
			  
		### LookupValue --- Stores actual values
			- id                           
			- lookup_type_id                  -- FK → LookupType                      
			- code                            -- System value (e.g. draft, confirmed) 
			- name                            -- Default label json                   
			- color                           -- UI color (optional)                  
			- icon                            -- UI icon (optional)                   
			- order                           -- Display order                        
			- is_default                      -- Active flag, only ONE default per LookupType (enforce constraint) 
			- entity_id                       -- for entity spesfic       
			- status_lookup_value_id          -- pending for entity spesfic                 
			- state                           -- activ/inactive    

		### LookupTransition  -- Prevents invalid operations
			- id             
			- lookup_type_id --  FK → LookupType  
			- from_value_id  --  FK → LookupValue 
			- to_value_id    --  FK → LookupValue   
			- state          -- active/inactive 

	##1.3 Icon Engine --  a centralized icon library where icons are grouped and reusable across multiple modules
	
		#### IconGroup
			- id
			- uuid
			- name -- group name for the icon
			- description
			- state         -- active, inactive
			
		### Icon
			- id            --  Primary key                        
			- uuid          --  Unique identifier                  
			- name          --  Icon name                          
			- group_id      --  FK → icon_groups   
			- lookup_type_id -- svg / image / url --- statically define function to return their value and display based on their type            
			- svg_content   --  Full SVG string (nullable)         
			- image         --  Stored image path or CDN link      
			- url           --  External icon URL                  
			- view_box      --  SVG viewBox (important for scaling)
			- width         --  Default width                      
			- height        --  Default height                     
			- tags          --  Search tags                        
			- state         --  active / inactive 

    ##1.4 EntityType and Party

		### EntityType
			- id
			- name                -- Human-readable type (Business Group, Organization, Branch, Shop ....)
			- code                -- Unique system code (BUSINESS_GROUP, ORG, BRANCH, SHOP)
			- level               -- Level in hierarchy
			- parent_id           -- parent type
			- description         -- Description of the scope type
			- state

		### Party -- this table includes customers, suppliers, entities, employees, users,  Party = identity in business world, User = identity in system world -- add party_id on users table, Every user is party, but not every party is a user
			- id  
			- uuid
			- name          -- Display name (person or entity, branch, shop)
			- entity_type_id  identity type like BG, Org, Bra (only for parties that are Haleta entities)
			- party_type_lookup_value_id -- FK LookupValue (PARTY_TYPE: PERSONAL / ENTITY)
			- phone         -- primary phone
			- email         -- primary email
			- tin           -- tax identification number (nullable)
			- is_walkin     -- TRUE if temporary/walk-in customer
			- state         -- active, inactive

	##1.5  Workflow and Approval --- work flow and approval for every ERP modules 
		### Workflow -- Defines configurable approval and operational workflow structures.
			- id                           
			- uuid
			- code
			- name
			- lookup_type_id           -- FK LookupType (like OrderStatus, etc.)
			- entity_id                -- entity spesfic work flow
			- description nullable
			- state

		### WorkflowStep --- Defines sequential approval or review stages within a workflow.
			- id
			- uuid
			- workflow_id
			- lookup_value_id      --- steps in this workflow
			- order                --- order of approval          
			- role_id              --- assing this step to spesfic role 
			- user_id              --- assing this step to spesfic user 
			- is_required BOOLEAN
			- state 

	##1.5 Subscription & Pricing  --- modular, feature-based and bundle pricing with tiered user plans, full subscription lifecycle management, billing cycles, invoices and payments, discounts, and trial handling.
	
			
		### BillingCycle -- Represents possible billing cycle methods in days (Monthly, yearly, quarterly)
			- id                               
			- name          -- monthly / yearly      
			- description   -- cycle details         
			- days          -- number of days        
			- state         -- active / inactive  

		### PricingCategory -- Defines the type/category of billable ERP like modules, features, plans.. products.
			- id	                                    
			- code  	           --PLAN, MODULE          
			- name	               --Display name
			- description	       --Details
			- state	               --active/inactive

		## PricingPlan  -- Represents a sellable plan (Basic, Pro, Enterprise, Module, Bundle, Feature, Usage)
			- id	                     
			- code	                      -- Unique business code
			- name	                      -- Item name
			- description	              -- Details
			- billing_cycle_id            -- monthly / yearly      
			- pricing_category_id	      -- FK -> SellableItemType
			- base_price                  -- Base subscription fee 
			- currency_id                 -- ETB, USD              
			- measurement_id              -- Pice, GB               null except usage category
			- max_users                   -- Included users        
			- trial_days                  -- Number of free trial days null, to know trial days for the plan  
			- version                     -- active version
			- state                       -- active / inactive   

		### PricingPlanVersion -- if we want to update the price for our plan we set price to keep safe for the subscribed plan
			- id
			- pricing_plan_id              --the updated plan 
			- currency_id                  --ETB, USD       
			- measurement_id               --Pice
			- max_users                    --Included users 
			- version                     --
			- price                       --
			- effective_from              --
			- effective_to                --

		### PricingPlanLiine -- Represents anything that can be sold or billed by plan. one priceing Plan have at lease one row pricing plan line
			- id                
			- plan_id           -- Pricing Plan details       
			- module_id	        -- Optional FK 
			- feature_id	    -- Optional FK null if it is module pricing 
			- included_in_baseprice       -- Included or paid add-on ????     
			- price             -- module price if not included 
			- state             -- active / inactive            

		### UsagePricingPlan: -- Defines what pricing plan the usage uses,example set user based price if the entity pass their default user count in pricing plan
			- id                                                          
			- plan_id            
			- billing_cycle_id   
			- price_per_unit     
			- free_limit          -- null if thre is no free        
			- overage_price       -- after usage limit    
			- currency_id         -- ETB, USD    
			- min_quantity	      -- min usage count                             
			- max_quantity	      -- max usage count, nullable
			- state               -- active / inactive              

		### SubscriptionDiscountType : Defines how discounts are calculated.
			- id	           
			- code	           -- NewYear, Holiday, Module, Feature, PromoCode, LoyalCustomerDiscount
			- name	           -- New Year, Holiday, Module, Feature, Promo Code, LoyalCustomerDiscount
			- state	           -- active/inactive

		###  SubscriptionDiscount --- Reusable discounts.
			- id                                              
			- name                  --  Discount name         
			- code                  --  generated promo code   nullable if type is not promo code
			- discount_type_id      --  NewYear, Promocode    
			- currency_id           --  ETB, USD              
			- module_id             --  Sales, Inventory       nullable
			- feature_id            --  ETB, USD               nullable
			- type_lookup_value_id  -- percentage / fixed  
			- value                 --  Discount value        
			- expires_at            --  Expiry date           

		### TrialSubscription (Tenant Level) : trial subscription, if the trial is expire they could not able to login 
			- id                                                        
			- entity_id                 -- Tenant                       
			- pricing_plan_id           -- Selected plan                
			- start_date                -- Trial start                  
			- end_date                  -- Trial expiration             
			- status_lookup_value_id    -- active / expired / cancelled 

		###  UsageTracking -- usage tracking by entity                                       
			- id
			- entity_id               -- entities that use this plan
			- plan_id                 -- which plan with type Usage
			- quantity                -- number of usage                   
			- measurement_id          -- unit / GB / request     
			- start_period            -- start period
			- end_period              -- end period
			- status_lookup_value_id  ---pending, paid

		### Subscription (Tenant Level): an entity have one active subsctiption
			- id                                                       
			- entity_id                 -- Tenant                      
			- pricing_plan_id           -- Selected plan                - for Default price plan
			- pricing_plan_version_id   -- Selected version             - for Default price plan
			- billing_cycle_id          -- monthly/yearly               - for Default price billin cycle
			- currency_id               -- ETB, USD                     - for Default
			- user_count                -- Active users                 - active user using system
			- start_date                -- Start                        - for Default
			- end_date                  -- Expiry                       - for Default
			- price                     -- Final price                   - sum of all subscription
			- status_lookup_value_id    -- active / expired / cancelled

		### SubscriptionLine (Tenant Level) entities subsctiption lists
			- id                                                                                       
			- subscription_id         --  tenant subscription                                          
			- subsciption_type        --  PricingPlanLine, Usage Plan, User Plan, SubscriptionDiscount 
			- reference_table_id      --  reference table id for user, module ..                       
			- billing_cycle_id        --  monthly/yearly --- nullable for discount 
			- currency_id             --  ETB, USD                                                     
			- start_date              --  Start                                                        
			- end_date                --  Expiry                                                       
			- price                   --  Final price                                                  
			- status_lookup_value_id  --  active / expired / cancelled                                 

		### Invoice --- after entity subscribe what they need, we provide invoice for payment 
			-  id                              --                                      
			-  subscription_id                 --  Subscription                        
			-  total_amount                    --  Total                               
			-  discount_amount                 --  Discount                            
			-  final_amount                    --  Payable                             
			-  billing_date                    --  Invoice date                        
			-  due_date                        --  Payment deadline                    
			-  wht			                   --  The Withholding Amount for  Service 
			-  hold                            --  VAT 7.5%                            
			-  excise_value                    --  if exise applied                    
			-  total_tax                       --  (VAT15%, VAT0, VATEX) + excise_value
			-  pre_tax_amount                  --  (quantity * unitPrice) - discount  
			-  total_amount                    --  (quantity * unitPrice)             
			-  taxable_amount_vat              --  (taxable_amount_ext - discount)    
			-  pre_tax_amount_with_discount    --  (pre_tax_amount + discount)        
			-  post_tax_price                  --  (pre_tax_amount + total_tax)       
			-  status_lookup_value_id          --  pending, paid, overdue    

		### InvoiceLine --- possible subscripiton lists for an entity 
			- id                              --                                      
			- invoice_id                      --  Invoice                             
			- subscription_line_id            --  ID of item                          
			- quantity                        --  Count                               
			- unit_price                      --  Price                               
			- total                           --  Line total                          
			- wht			                  --  The Withholding Amount for  Service 
			- hold                            --  VAT 7.5%                            
			- excise_value                    --  if exise applied                    
			- total_tax                       --  (VAT15%, VAT0, VATEX) + excise_value
			- pre_tax_amount                  --  (quantity * unitPrice) - discount  
			- total_amount                    --  (quantity * unitPrice)             
			- taxable_amount_vat              --  (taxable_amount_ext - discount)    
			- pre_tax_amount_with_discount    --  (pre_tax_amount + discount)        
			- post_tax_price                  --  (pre_tax_amount + total_tax)        
			- status_lookup_value_id          --  pending, paid, overdue     

		### Payment
			- id              
			- invoice_id                      -- Invoice            
			- amount                          -- Paid amount        
			- payment_method                  -- card, cash, bank   
			- transaction_ref                 -- External reference 
			- payment_date                    -- Date               
			- status_lookup_value_id          -- success, failed                         
			
#2. Module, User, Role and Permission Management

	##2.1  User Related ---
		### UserDetail
			- id
			- party_id        -- (only if INDIVIDUAL / entity_type_id null in party tabl)
			- first_name
			- middle_name
			- last_name
			- phone (unique)
			- email (unique)
			- photo
			- gender
			- birth_date
			- national_id (nullable) - same user for multiple entity

		### User
			- id
			- uuid
			- full_name
			- phone
			- email
			- photo
			- password
			- login_count
			- user_detail_id
			- state  -- active, inacitve

		-- Two-factor authentication is POLICY DRIVEN. The global mode is the floor:
		-- OFF (nobody), OPTIONAL (users may opt in themselves), REQUIRED (everyone).
		-- Under OPTIONAL, scope rules on a user, role or entity require or exempt it:
		-- the most specific rule wins (user, then role, then entity; a child entity
		-- beats its parent), a tie requires, and an entity rule covers its descendants.
		-- Each rule records its authority: a SYSTEM rule (super admin) outranks an
		-- ENTITY rule (entity admin). REQUIRED forces everyone except SYSTEM exemptions. Codes go to the email or phone already on
		-- the account. Method ids come from App\Constants\Otp\OtpMethod (1 = EMAIL,
		-- 2 = SMS); modes from App\Constants\TwoFactor\TwoFactorMode (1 OFF, 2 OPTIONAL,
		-- 3 REQUIRED).

		### TwoFactorSetting -- one global row, admin editable, seeded OFF
			- id
			- uuid
			- mode                     -- 1 OFF, 2 OPTIONAL, 3 REQUIRED; default 1
			- allowed_methods          -- jsonb array of method ids, default [1,2]
			- code_expiry_seconds      -- default 120
			- max_attempts             -- verify attempts per challenge, default 5
			- resend_cooldown_seconds  -- default 60; applies to re-sending the SAME method only
			- max_resends              -- sends per challenge AFTER the first, default 3
			- challenge_ttl_seconds    -- default 600
			- state
			- user_id                  -- nullable, the admin who last edited the policy

		### TwoFactorRoleRule -- require or exempt the holders of a role
			- id
			- two_factor_setting_id
			- role_id
			- rule                     -- 1 REQUIRE, 2 EXEMPT
			- authority                -- 1 SYSTEM (super admin), 2 ENTITY (entity admin)
			- state
			- user_id                  -- nullable, who set the rule

		### TwoFactorEntityRule -- require or exempt everyone in an entity and its descendants
			- id
			- two_factor_setting_id
			- entity_id
			- rule                     -- 1 REQUIRE, 2 EXEMPT
			- authority                -- 1 SYSTEM (super admin), 2 ENTITY (entity admin)
			- state
			- user_id                  -- nullable, who set the rule

		### UserTwoFactorProfile -- per-account state
			- id
			- uuid
			- user_id                  -- UNIQUE
			- enabled
			- rule                     -- nullable; 1 REQUIRE, 2 EXEMPT (admin's rule; the holder's own choice is `enabled`)
			- rule_authority           -- nullable; 1 SYSTEM, 2 ENTITY
			- rule_set_by              -- nullable, the admin who set the rule
			- preferred_method         -- nullable
			- state

		### TwoFactorCode -- delivered one-time codes; single use, deleted when spent
			- id
			- user_id
			- code                     -- 6 digits; short lived, so stored as delivered
			- method
			- contact                  -- the address or number it was sent to
			- expires_at
			-- index (user_id, method)

		### TwoFactorChallenge -- a login past its password step, awaiting the second factor
			- id
			- uuid
			- token_hash               -- UNIQUE, sha256 of the opaque token; plaintext is never stored
			- user_id
			- method                   -- nullable, the method last used to send
			- attempts
			- resends
			- last_sent_at             -- nullable
			- ip                       -- nullable
			- user_agent               -- nullable
			- credential               -- the login credential used
			- verified_at              -- nullable
			- consumed_at              -- nullable; consumed = unusable
			- expires_at

		### Role
			- id
			- uuid
			- name 
			- entity_id nullabe -- for spesfic entity
			- unique_per_user -- only on one place the user shuld be assigned
			- unique_per_scope -- only one person assigned for this role in a spesfic entity type
			- is_system
			- description -- nullabe 
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis
			- state  -- active, inacitve

		### RoleEntity --- for which entity the role is available
			- id
			- role_id
			- entity_type_id
			- state  -- active, inacitve

		### PermissionGroup
			- id 
			- name --  should be jsonb
			- code
			- level
			- is_group
			- permission_group_id
			- state  -- active, inacitve

		### Permission
			- id
			- name ---  jsonb
			- key
			- unique_per_user -- only on one place the user shuld be assigned
			- unique_per_scope -- only one person assigned for this role in a spesfic scope
			- module_id 
			- feature_id nullabe
			- permission_group_id
			- allowed_roles --nullabe
			- state  -- active, inacitve

		### PermissionEntity --- for which entity the permission is available
			- id
			- permission_id
			- entity_type_id
			- state  -- active, inacitve

		### RolePermission
			- id
			- role_id
			- permission_id -- habib why we add softdeletes here
			- state  -- active, inacitve

		### UserRoleBinding
			- id 
			- user_id
			- role_id
			- entity_id
			- include_descendents(if scope Business Group, entity and include_descendents true means apply for branch)
			- start_at
			- end_at nullabe
			- state  -- active, inacitve

		### UserRoleBindingDescendent
			- id
			- user_id
			- entity_id
			- include_descendents t
			- user_role_binding_id 
			- user_role_binding_descendant_id
			- state

		### UserPermissionOverride
			- id
			- user_id
			- permission_id
			- entity_id
			- include_descendents
			- allow      
			- start_at
			- end_at
			- state  -- active, inacitve

		### UserPermissionOverrideDescendant
			- id
			- user_id 
			- entity_id
			- include_descendents
			- user_permission_override_id
			- user_permission_override_descendant_id

	##2.2  Module Related ---	

		### ModuleGroup
			- id
			- name
			- state  -- active, inacitve

		### Module
			- id
			- uuid
			- name
			- code
			- icon
			- color
			- module_group_id
			- description
			- state  -- active, inacitve

		### Feature --- premium
			- id
			- uuid
			- name
			- code -- unique and not to be modified , P001
			- module_id
			- state  -- active, inacitve

		### Module Subscription -- what about user subsciption
			- id
			- module_id
			- entity_id
			- start_at
			- end_at
			- state  -- active, inacitve

		### FeatureSubscription
			- id
			- feature_id
			- entity_id
			- start_at
			- end_at
			- state  -- active, inacitve
		
#3. Administrative Structure, TaxCenter, Sector, Currency Management

	##3.1 Administrative Structure

		### Country
			- id 
			- code           -- Code (ET, US)
			- name           -- Country name
			- alphaCode      -- alphabet code like ETH, ..
			- flag           -- country flag
			- currency       -- Currency code (ETB, USD)
			- phone_code     -- Phone prefix (+251, +1)
			- state          -- Status (active / inactive)

		### AdminLevel
			- id   
			- country_id       -- Country reference (ET)
			- name             -- Level name (Region, Zone, Woreda)
			- level            -- Hierarchy level (1 = highest)
			- has_child        -- Has children (true / false)
			- is_code_manual   -- if it is true design form for code 
			- is_pivotable     -- for tracking history
			- state            -- Status (active / inactive)         -- Status (active / inactive)

		### AdminLevelHistoy
			- id
			- admin_level_id   
			- country_id       -- Country reference (ET)
			- name             -- Level name (Region, Zone, Woreda)
			- level            -- Hierarchy level (1 = highest)
			- has_child        -- Has children (true / false)
			- is_code_manual    -- if it is true design form for code 
			- is_pivotable

		### AdminLevelParent
			- id
			- parent_admin_level_id
			- child_admin_level_id

		### AdminType
			- id  
			- name      -- Type name (Region, City Administration, Sub-city)
			- admin_level_id  -- Related AdminLevel ID

		### AdminTypeHistory
			- id  
			- admin_type_id
			- name      -- Type name (Region, City Administration, Sub-city)
			- admin_level_history_id  -- Related AdminLevel ID

		### AdminUnit
			- id
			- uuid   
			- country_id       -- Country reference (ET)
			- name             -- Unit name (Addis Ababa, Oromia)
			- admin_level_id   -- AdminLevel reference
			- admin_type_id  nullable  -- AdminType reference  
			- parent_admin_unit_id  nullable   -- Parent AdminUnit ID
			- code             -- nullable code (01, 02) 
			- abbrevation       --- nullable Short code (AA, OR) 
			- longitude nullabe
			- latitude nullabe
			- state            -- Status (active / inactive)

		### AdminUnitHistory
			- id    
			- name             -- Unit name (Addis Ababa, Oromia)
			- code            -- nullable code (01, 02) 
			- abbrevation     --- nullable Short code (AA, OR) 
			- admin_unit_id    -- AdminUnit reference
			- country_id       -- Country reference (ET)
			- admin_level_history_id   -- AdminLevel reference
			- admin_type_history_id  nullable  -- AdminType reference    
			- parent_admin_unit_history_id  nullable   -- Parent AdminUnit ID
			- longitude nullabe
			- latitude nullabe
			- valid_from     -- Start date
			- valid_to       -- nullable End date if it is nullable it means active

		###  AdminPivot
			- id
			- admin_unit_history_id -> (Woreda, Locality)

		###  AdminPivotMap
			- id
			- admin_pivot_id
			- admin_unit_history_id

	##3.2 TaxCenter, Sector, Currency

		### TaxCenter
			- id
			- uuid
			- name
			- code
			- longitude
			- latitude
			- admin_level_id 
			- admin_unit_id # where it is located
			- state  -- active, inacitve

		### TaxCenterHistory
			- name
			- code
			- admin_pivot_id
			- administrative_level

		### Sector ---  Type of activities entity engaged 
			- name --- MANUFACTURING , FINANCIAL INTERMEDIATION, INSURANCE, REAL ESTATE AND BUSINESS SERVICES, COMMUNITY, SOCIAL AND PERSONAL SERVICES
			- code
			- description
			- entity_id -- if entities add sector
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis, reject
			- state     -- active, inacitve
		
		### Currency
			- code ETB
			- name Ethiopian Birr
			- symbol  Br, $
			- is_base BOOLEAN -- System base currency (only ONE allowed)
			- state  -- active, inacitve

## 4. Tenant, Location, Employee, Customer Management

	##4.1 Employee, Customer

		### Employee
			- id
			- uuid
			- entity_id -- for which entity this belongs
			- party_id
			- state

		### CustomerGroup
			- name --- table Wholesale, Retail ...
			- description nullabe
			- entity_id
			- status_lookup_value_id  --- pending
			- state            -- active, inacitve

		### Customer
			- id
			- uuid
			- party_id
			- entity_id  -- for which entity this belongs
			- customer_group _id   -- retail, wholesale
			- credit_limit      -- allowed credit
			- loyalty_enabled   -- TRUE/FALSE
			- state             -- active, inactive

		### supplier
			- id
			- uuid
			- party_id
			- entity_id  -- for which entity this belongs
			- type_lookup_value_id -- local, international
			- lead_time_days   -- delivery lead time
			- state             -- active, inactive

	##4.2 Entity Related

		### LegalEntityType
			- id
			- name --- (PLC, Share Company, Sole Proprietorship, NGO, Personal)
			- abbreviation 
			- type -- Private or Government
			- state  -- active, inacitve

		## Entity 
			- id
			- uuid
			- name                -- Name of the node e.g. "QMT Bussines Group", "QMT Addis Branch", "QMT Bole Shop"
			- code                -- Unique business identifier (e.g., QMT-BG-001, QMT-BR-ADDIS-01, QMT-BS-01)
			- entity_type_id      -- Reference to EntityType (defines level: group/org/branch/shop)
			- parent_id           -- Self reference to parent scope (builds hierarchy)
			- path                -- It stores the full path from root to the node, the actula id for node (e.g., /1/2/3/) 
			- is_group            -- TRUE if this scope can have children
			- party_id            -- FK → Party.id (for legal entity mapping)
			- admin_unit_id       -- FK → AdminUnit (lowest administrative unit)
			- type_lookup_value_id      -- ('retail', 'hospitality', 'mixed')
			- abbreviation   nullabe -- Abbreviation of name
			- has_detail   boolean   -- 
			- latitude               -- Geolocation latitude
			- longitude              -- Geolocation longitude
			- state                  -- active / inactive

		### EntityDetail
			- id
			- legal_entity_type_id   -- Reference to LegalEntityType (PLC, NGO, etc.)
			- logo                   -- Image / logo
			- entity_id              -- the entity this detail belongs to 
			- tin                    -- Tax Identification Number
			- vat_reg_number         -- VAT registration number
			- vat_reg_date           -- VAT registration date
			- email                  -- Contact email
			- phone                  -- Contact phone
			- house_number           -- Address house number (if applicable)
			- trade_name             -- Official trade name
			- legal_name             -- Legal company name
			- tax_center_id          -- FK → Tax center
			- number_of_branches     -- Number of branches (for entity)
			- number_of_employees    -- Number of employees
			- date_established       -- When the entity/entity was established
			- is_primary            nullable -- TRUE / FALSE (main branch/shop)

		### EntityHistory
			- id 
			- name
			- entity_id
			... copy of Entity table

		### EntityDetailHistory
			- id 
			- entity_detail_id
			- entity_history_id
			... copy of scope detail table

		### EntityPivot
			- id 
			- entity_history_id
			- entity_detail_history_id

		### EntityAddress
			- id
			- admin_pivot_id
			- entity_pivot_id
			- tax_center_history_id
			- state  -- active, inacitve

		### EntitySector
			- id
			- entity_id
			- sector_id
			- is_primary -- primary sector 
			- state  -- active, inacitve

		### EntityCostingRule 
			- id
			- entity_id
			- type_lookup_value_id  -- (FIFO, WAC)
			- state  -- active, inacitve

		### EntityBaseCurrency --- Each entity should define its accounting currency.
			- id 
			- entity_id
			- base_currency_id (FK currencies.id)
			- state  -- active, inacitve

		### Outlet --- Represents transaction-level operational units (POS locations).Every outlet operates from a default stock location
			- id
			- uuid
			- name                    -- Outlet name (POS location)
			- entity_id               -- Tenant
			- admin_unit_id           -- Admin Unit
			- default_location_id     -- Default stock location (nullable)
			- state  

	##4.3 Location Related

		### LocationType
			- id
			- uuid
			- name                    -- Human name (Warehouse, Shelf, Bin, Cold Storage)
			- code                    -- Unique code (warehouse, shelf, bin)
			- category_lookup_value_id         -- (physical | logical | virtual)
			- level                   -- Depth level (1=root)
			- parent_id               -- Optional parent type (type hierarchy) (nullable)
			- is_stock_holder         -- TRUE = can hold stock
			- entity_id               -- Tenant-specific override (nullable)
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis, reject
			- state 

		### Location 
			- id
			- uuid
			- name                    -- Location name (Main Warehouse, Shelf A, Bin A1)
			- code                    -- Unique internal code
			- entity_id               -- Tenant
			- admin_unit_id           -- admin units (nullable) 
			- location_type_id        -- FK → LocationType
			- parent_id               -- Parent location (hierarchy)
			- is_stock_holder         -- TRUE = can hold stock
			- path                    -- Hierarchy path (/1/5/12/)
			- level                   -- Depth level (1=root)
			- is_group                -- TRUE = parent node, FALSE = leaf node
			- latitude                -- optional geo location (nullable)
			- longitude               -- optional geo location (nullable)
			- state  

## 5. Brand, Measurement, Item & Product Management

	##5.1 Brand and Measurement

		### Brand
			- id
			- uuid
			- name
			- code
			- description (nullable)
			- logo_url (nullable)
			- entity_id (nullable)  -- if you allow custom brand per tenant
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis
			- state BOOLEAN 
			
		### MeasurementCategory --- measurement category .
			- id 
			- name -- like mass, tempreture, current, liquid
			- state

		### Measurement --- list of possible measurement .
			- id
			- uuid
			- name            (Kilogram, Piece, Liter)
			- name_plural     (Kilograms, Piecies, Liters)
			- symbol          (kg, pcs, l)
			- measurement_category_id
			- is_enabled_for_sale --- in order to be compatable with the MoR set true ...   
			- has_decimal_support --- boolean to check the measurement accept decimal values or not
			- code --- unique 3 digit string to communicate with EIMS(Electronic invoicing management system)
			- entity_id --- measurement registered by enitity
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis
			- state -- active / in active

		### MeasurementConversion --- Universal unit relationships across system, NOT packaging. Defines conversion rules between measurements. its physics
			- id
			- from_measurement_id (measurements.id)
			- to_measurement_id   (measurements.id)
			- conversion_rate (number of TO-units that make up one FROM-unit)			
			- entity_id --- measurement registered by enitity
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis
			- user_id
			- state

	##5.2 Item

		### ItemCategory --- Hierarchical categorization of items.
			- id
			- uuid
			- name
			- code 
			- level
			- is_group -- if it is true  not avialiabe in item register category dropdown list
			- parent_id (item_categories.id, nullable)
			- state

		### ItemCategoryBrand 
			- id
			- brand_id
			- item_category_id
			- state

		### Item --- Generic definition of what is being sold or consumed.
			- id
			- uuid
			- name
			- item_category_id (item_categories.id)
			- type_lookup_value_id ('goods','service')
			- entity_id      --- entity spesfic item		
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis
			- state --- active, deactive

		### ItemMeasurements --- Possible item measurements
			- id
			- item_id
			- measurement_id
			- entity_id      --- entity spesfic item measurement		
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis
			- state

	##5.3 Product
		### Batch -- Batch/Serial/Expiry = Instances created during StockIn
			- id
			- uuid
			- batch 001
			- entity_id       -- entity spesfic batch		
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis
			- state

		### ProductAttribute  --- Defines configurable attributes for both pos types .
			- id (PK)                 
			- name                         -- Size, Color, Flavor, Temperature, Gender 
			- input_type                   -- text | number | boolean | select
			- applied_lookup_value_id      -- 'variant_only', 'product_only', 'both'
			- ui_component                 -— input, select, toggle, date, radio, che..., textarea, colorpicker  	
			- entity_id                    -- entity based attributes	
			- status_lookup_value_id       -- pending, acceptForAll, acceptForThis
			- state 

		### ProductAttributeValue --- Allowed values for an attribute.
			- id (PK)
			- product_attribute_id (FK)
			- value                 -- Small, Medium, Large, XL / Red / Blue, Male, Female
			- order                 -- display order
			- entity_id             -- entity based attribute values	
			- status_lookup_value_id       -- pending, acceptForAll, acceptForThis
			- state

		### ProductGroup !!! --- Sales filtering, POS quick buttons, Reports, Discounts, Category analytics
			- id
			- uuid
			- name
			- level
			- parent_id (productGroups.id, nullable)
			- is_group -- if it is true  not avialiabe in product register product group dropdown list
			- entity_id      --- entity spesfic product group		
			- status_lookup_value_id -- pending, acceptForAll, acceptForThis
			- state

		### EntityProductGroup
			- product_group_id
			- entity_id
			- state -- active / inactive

		### Product  --- Organization based product list .
			- id
			- uuid
			- code
			- name
			- sku                     -- internal sellable code TSRM
			- barcode                 -- scanned identity
			- color --- for easy access during sale
			- item_id (items.id)
			- entity_id
			- product_group_id (productGroups.id)
			- parent_id    -- NULL = main product, NOT NULL = variant
			- product_type --- Direct Sale, Bundle, Combo
			- bussiness_lookup_value_id -- Sale, Purchase, Both Sales and Purchase
			- attribute_values json ---  for easily access or cache
			- is_fixed_asset  BOOLEAN
			- has_serial_number  BOOLEAN
			- has_warranty  BOOLEAN
			- is_variant  BOOLEAN         --- if true the product itself is a variant
			- measurement_id ---  BASE INVENTORY UNIT, default_measurement_id, if is_variant is true. All stock is stored in base units; all sales are converted to base units before inventory changes.
			- brand_id (FK brands.id) 
			- has_alternative BOOLEAN --- if it is true register alternative produts
			- has_ingredient BOOLEAN --- if it is true register ingredients --- like piza has_ingredient == true is_localy_produced == false
			- is_localy_produced BOOLEAN --- for localy produced item  --- like paty has_ingredient == is_localy_produced == true
			- is_tax_included BOOLEAN --- set price with tax or without tax 
			- track_stock BOOLEAN --- Should this product affect inventory 
				--- null for product with is_variant true,  if is_for_all_variants true in parent products
			- track_batch BOOLEAN --- Do we track lot/batch for this product?
			- track_expiry BOOLEAN --- Does this product expire?
			- is_transferable BOOLEAN ---
			- costing_rule --- to give spesfic consting rule per product
			- is_for_all_variants BOOLEAN --- the properties here applied to all variants under this product 
			- state

		### ProductVariantOption --- Links variant to attribute values.
			- id (PK)
			- product_id (FK) TSRM
			- product_attribute_value_id (FK)  --- if the product variant value is from select option
			- product_attribute_id (FK)        -- if product_attribute_value_id is null this product_attribute_id should have values  
			- value                            --- if the value is custom like color, temperature  when product_attribute_id is not null 
			- attachment				       -- If the attribute value has any image
			- state

		### ProductIngredient --- What inventory items are consumed to produce ONE menu item for pos hospitality only?
			- id (PK)
			- menu_product_id   -- the Pizza, Paty variant being produced
			- ingredient_product_id --  Flour, Cheese, Tomato, Paty
			- quantity_required
			- measurement_id (FK)
			- waste_percent (nullable)     -- Cooking loss %
			- use_alternative BOOLEAN      --  if it is true register on product_ingredient_alternative
			- is_optional BOOLEAN          -- Optional ingredient
			- state

		### ProductAlternative
			- id
			- from_product_id
			- to_product_id
			- state -- active / inactive

		### ProductIngredientAlternative
			- id (PK)
			- menu_product_ingredient_id   -- the Cheese, Tomato
			- product_alternative_id    --  CheeseAlt, TomatoAlt
			- quantity_required
			- measurement_id (FK)
			- waste_percent (nullable)     -- Cooking loss %
			- is_optional BOOLEAN          -- Optional ingredient
			- state

		### ProductModifier --- Optional add-ons selectable at POS for pos type hospitality. Which product allow which product.
			- id
			- uuid
			- name              -- Extra cheese, Extra sauce
			- entity_id         --- entity spesfic modifier		
			- status_lookup_value_id   -- pending, acceptForAll, acceptForThis
			- state

		### ProductModifierItem --- Optional add-ons selectable at POS for pos type hospitality. Which product allow which  product.
			- id (PK)
			- product_modifier_id	   -- Extra cheese
			- base_product_id        -- Pizza, Burger
			- added_product_id       -- Cheese
			- state

		### ComboBundleConfig
			- id
			- uuid
			- name                      --- Smartphone Package
			- product_id                -- main salable item (bundle/combo product) Smartphone Package, BreakFast Combo
			- type_lookup_value_id      -- bundle | combo
			- base_price null           -- base selling price for combo
			- state

		### ComboBundleGroup -- combo choice + product group name 
			- id
			- uuid
			- name --- hot, pastry
			- free_item_quantity -- same amount with  max_item_quantity if type bundel
			- max_item_quantity -- same amoutn with free_item_quantity if type bundle	
			- entity_id
			- state

		### ComboBundleConfigGroup -- possible choice for combo and 1 row for a single product bundle 
			- id
			- uuid
			- combo_bundle_config_id
			- combo_bundle_group_id
			- state

		### ComboBundleItem
			- id
			- uuid
			- combo_bundle_group_id
			- product_id
			- extra_price null  -- for combo, null if it is bundle
			- quantity null  -- for bundle, null if it is combo
			- default -- main product to make it bundle or combo
			- state

		### ProductBrand
			- id 
			- brand_id
			- product_id
			- state

		### ProductMeasurement --- Possible product measurement
			- id
			- product_id (products.id)
			- measurement_id (measurements.id)
			- state

		### ProductMeasurementConversion --- get products possible conversion rate
			- id
			- product_id
			- measurement_conversion_id
			- state

		### EntityProduct --- to know products sold in a spesfic shope
			- id
			- entity_id
			- product_id
			- state

		### WarrantyType ---  (Standard, Extended, etc.)
			- id
			- name
			- description
			- entity_id  -- for which entity this belongs
			- status_lookup_value_id -- pending
			- state

		### WarrantyTypeHistory
			- id
			- name
			- warranty_type_id
			- entity_id  -- for which entity this belongs
			- status_lookup_value_id -- pending
			- description
			- state

		### ProductWarrantyPeriod
			- id
			- product_id
			- warranty_type_id
			- days

		### ProductWarranty 
			- id
			- product_id
			- warranty_type_history_id
			- customer_id
			- type_lookup_value_id -- invoice / order, manual, repair
			- source_id nullabe
			- source_line_id
			- start_date
			- end_date
			- state

		### ProductBatch -- State (current reality) → what exists now in stock with spesfic batch / it may update from stock in
			- id
			- uuid
			- product_id
			- location_id
			- batch_id -- actual batch (B001)
			- serial_no -- one serial per row (nullable)
			- expiry_date -- actual expiry
			- manufactured_date
			- quantity
			- updated_at
			- state

		### Product Media ????
			- id
			- product_id
			- type_lookup_value_id (image, video, url, document)
			- value -- nullable use it for url 
			******* if the type is image, document, video
				- file_name      -- original file name
				- file_path      -- storage path (e.g., /uploads/products/img1.jpg)
				- extension      -- jpg, png, webp
				- size           -- file size
			******* end *******
			- is_primary     -- for display in menue or on the web
			- state

		### ProductInventoryPolicy --- feature for procurement
			- id
			- product_id 
			- entity_id  -- for which entity this belongs nullable
			- location_id  nullable    --- location where the rule applies
			- reorder_level	          ---level that triggers reorder
			- reorder_quantity          -- recommended purchase quantity
			- min_order_quantity        -- not allowed to order quantity less than
			- minimum_stock_level	      --- lowest allowed inventory before the system blocks operations.
			- maximum_stock_level	      --- maximum storage capacity
			- safety_stock	          --- extra stock reserved to protect against uncertainty.emergency level 
			- lead_time_days	          --- number of days supplier takes to deliver / supplier lead time
			- state
	
## 6. Stock Operation, Document / Voucher --- The systems organize location operations using standard business documents that control procurement, stock movement, sales, and inventory adjustments.
	
	##6.1 Document

		### DocumentType / VoucherType
			- id
			- uuid
			- code -- GRN, SIV, TRANSFER, ADJUSTMENT, WASTE, IWGP, OWGP, STS, GRN sufix-prifix based on location while using doc number
			- name -- Goods Receiving Note, Store Issue Voucher, Transfer Voucher, Stock Adjustment, Waste Voucher, INWARD Gate Pass / OUTWARD Gate Pass, Stock Taking Session, cash sales, credit sales, Credit Note, Debit Note, Sales Invoice...
			- description -- nullable Explanation of document purpose
			- affects_stock BOOLEAN -- like Quality & Compliance Documents like Inspection report, Quality approval, Compliance certificate may not affect 
			- affects_finance BOOLEAN -- like sales document may affect 
			- requires_approval BOOLEAN -- Whether approval workflow is needed
			- entity_id -- nullable but entity can define their document type
			- is_system --- predefined during dev..
			- allowed_digit --- doocument sequence digit 
			- posting_lookup_value_id --- AUTO, MANUAL, SCHEDULED
			- status_lookup_value_id --- pending, approved_for_entity, approved_for_all, reject
			- workflow_id            --- set default approval work flow
			- state

		### ModuleDocumentType -- entity may use documents based on their usage so that they can set first.
			- id
			- module_id
			- document_type_id			
			- entity_id -- nullable but entity can define their document type
			- status_lookup_value_id --- pending, approved_for_entity, approved_for_all, reject
			- state

		### OperationDocumentType -- entity may use documents based on their operations so that they can set first.
			- id
			- document_type_id
			- operation_lookup_value_id ---IN, OUT, TRANSFER_IN, TRANSFER_OUT, ADJUSTMENT, StockTaking...
			- entity_id -- nullable but entity can define their document type
			- status_lookup_value_id --- pending, approved_for_entity, approved_for_all, reject
			- state

		### DocumentSequence  -- Controls document numbering (prefix, suffix, running number).????
			- id      
			- uuid                          
			- document_type_id         -- document type                     
			- entity_id                -- Organization/tenant               
			- location_id              -- Optional location-based numbering 
			- prefix                   -- Beginning of document number      
			- suffix                   -- Ending part (optional)            
			- current_number           -- Last used number                  
			- reset_lookup_value_id    -- yearly / monthly / never , need static function to reset sequence
			- fiscal_year_id           -- nullable 
			- last_reset_at            -- nullable     
			- state                    -- active / inactive   

		### Document -- This is the central document table used by all operations. It represents every business document. ????
			- id                         
			- uuid                    --  Global unique ID          
			- document_number         --  Generated unique number / from document sequence  
			- document_type_id        --  Type of document          
			- entity_id               --  Tenant/company            
			- location_id             --  Where operation happens   
			- document_id             --  if there is a parent document to initiate this document        
			- reference_no            --  add external system reference / manual referench that you have
			- document_date           --  Business date             
			- posting_date            --  Accounting/posting date 
			- status_lookup_value_id  --  draft / comepleted / posted / cancelled
			- posting_lookup_value_id -- unposted, posted, reversed
			- created_by              --  User who created          
			- approved_by             --  User who approved   
			- can_referenced          -- act as a reference for other documents      
			- remarks                 --  Additional notes      

		# DocumentApproval -- Tracks approval actions performed against documents.
			- id
			- uuid
			- document_id
			- workflow_step_id
			- user_id               --- nullable
			- remarks nullable
			- approved_at nullable

		### DocumentAttachment -- one docuemt may have many attachments. ????
			- id
			- document_id
			- type_lookup_value_id (image, video, url, document)
			- value -- nullable use it for url 
			******* if the type is image, document, video
			- file_name      -- original file name null if it is url
			- file_path      -- storage path (e.g., /uploads/products/img1.jpg) null if it is url
			- extension      -- jpg, png, webp null if it is url
			- size           -- file size null if it is url
			******** end ******
			- state          --- hide the attachement 

	##6.2 Stock Operation

		### StockSummary --- unique for product in one location, Cached current stock (derived from ledger).Summary , calculated balance
			- id
			- uuid
			- product_id (products.id)
			- product_batch_id nullabe          -- inorder to know by wich batch 
			- measurement_id                    -- deafult inventory measurement  ????
			- entity_id                         --- for which entity this summary belongs to 
			- location_id (locations.id)        --- in which location
			- physical_qty	                    -- Total items of this batch currently on the shelf.
			- reserved_qty	                    -- Items of this specific batch allocated to pending orders.
			- available_qty	                    -- physical_qty - reserved_qty. This is what the POS or Web app sees
			- unit_cost                         -- current cost of the product based on entity costing rule
			- updated_at
			- state

		### InventoryValuationLayer -- It tells us how many units we have, what each cost, and how much is left . by using costing rule ????
			- id 
			- uuid             
			- product_id              -- Reference to the specific product variant
			- product_batch_id        -- Batch (nullable)
			- location_id             -- Warehouse where this stock is located
			- measurement_id          -- by which measurement the taking session conducted
			- quantity                -- Quantity added or removed in this layer
			- unit_cost               -- Cost per unit for this batch/operation
			- total_cost              -- Total cost = quantity * unit_cost
			- remaining_qty           -- Quantity remaining in stock from this layer
			- document_id             -- by which document this valuation updated, by sales , by other stock operations ....  as a reference   
			- state                   -- active and inactive , if it is active it shows the current valuatin layer for that spesfic product

		### StockOperation
			-- for IN  .. physically receiving goods into a location(Supplier delivers goods, Internal transfer arrives, Opening stock is entered). Stock receiving header. “Receiving Note / GRN (Goods Receipt Note)” -> When?, Where?, Overall status?
			-- for OUT ..Issuing / Consumption 
			-- for Transfer .. Warehouse-to-location movement.
			-- For Adjustment ..What is physically in the location does NOT match what the system stays
			-- reason_lookup_value_id, status_lookup_value_id may be depend on operation_lookup_value_id, 
			- id                       
			- uuid  
			- barcode	
			- name                      -- nullable but we can give name for our operation
			- document_id               -- Reference to Document
			- operation_lookup_value_id --- STOCK_IN, STOCK_OUT, TRANSFER_IN, TRANSFER_OUT, ADJUSTMENT_PLUS, ADJUSTMENT_MINUS
			- entity_id                 -- Tenant
			- source_location_id        -- From location (nullable)
			- destination_location_id   -- To location (nullable) for transfer 
			- operation_date            -- Business date, stock in date, transfer date, adjustment date....
			- posting_date              -- Accounting date, if it is posted to accounting module else nulll
			- reason_lookup_value_id    -- in, sale, damage, expired, internal_use / used for stock out, adjustment operation
			- status_lookup_value_id    -- draft, initiated, completed, pending, completed, posted, cancelled, rejected
			- remarks                   -- Notes
			- created_by                -- User
			- approved_by               -- User


		### StockOperationLine
			- id             
			- stock_operation_id   -- Parent operation
			- product_id           -- Product
			- product_batch_id     -- Batch (nullable)
			- quantity             -- Quantity
			- unit_cost            -- nullable Cost per unit
			- total_cost           -- nullable Total cost
			- measurement_id       -- Unit of measure
			- system_qty           --- nullable it's important for adustment 
			- physical_qty         --- nullable it's important for adustment 
			- difference           --- nullable it's important for adustment 
			- supplier_id               --- nullable , supplier may be the orginazation it self or any other suppliers example paty produced by them selves or other org
			- state                -- active

		### StockOperationBatch -- when we insert data to this table we have to update the quantity or register as new in product batch table.
			- id                        
			- stock_operation_line_id   -- Parent line 
			- batch_id                  -- Batch 
			- serial_no                 -- Serial (nullable) 
			- expiry_date               -- Expiry 
			- manufactured_date         -- MFG date 
			- quantity                  -- Quantity 
			- system_qty                --- nullable it's important for adustment 
			- physical_qty              --- nullable it's important for adustment 
			- difference                --- nullable it's important for adustment 
			- state

		### StockOperationPrice 
			-- product price in different measurement during stock in if they use sales module 
			-- when we set price during stock in the system fetch price from price list items with that product id with corresponding measurement so we can update or set other price and save at the same time on this table and on price list item with base price category.
			- id
			- uuid                   
			- stock_operation_line_id   -- Parent line
			- unit_price 				-- Conditional
			- measurement_id 			-- Conditional
			- state

		### StockLedger
			- id                       
			- product_id                            --  Product
			- product_batch_id nullabe
			- measurement_id                        -- deafult inventory measurement  ????
			- entity_id                             --- the one who ledger this row
			- location_id                           --  Location
			- operation_lookup_value_id             ---IN, OUT, TRANSFER_IN, TRANSFER_OUT, ADJUSTMENT ....
			- quantity                              --  + or -
			- unit_cost                             --  Cost
			- total_cost                            --  Total
			- unit_price nullable                   -- stock out by sales 
			- total_price nullable                  -- stock out by sales 
			- stock_operation_id                    --  Link to operation
			- inventory_valuation_layer_id          -- the cost associated with this movement.

		### StockReservation --- reserved or draft item order should be register here 
			- id
			- entity_id                             --- for which entity this belongs to                       
			- location_id
			- product_id                            --  Product
			- product_batch_id                      -- nullabe
			- measurement_id                        -- deafult inventory measurement
			- quantity
			- document_id                          -- document that trigger this reservation
			- state                                -- if it is inactive the product is not reserved by this quantity

		### GatePass --- Government, Manufacturing ...The purpose is physical control of inventory movement.
			- id
			- uuid
			- barcode
			- document_id	
			- entity_id		
			- gatepass_type_lookup_value_id  -- inward, outward	
			- source_location_id                 -- From location (nullable)
			- destination_location_id            -- To location (nullable) for transfer 
			- driver_name nullable
			- plate nullable                     -- bemekina techino emiweta kehone
			- issued_to                          --- receiver from users table 
			- issued_by                          --- staff initiate document, from users table
			- issued_at
			- state

		### GatePassLine  --- product list with measurement and quantity for a single gate pass ????
			- id
			- quantity
			- gatepass_id
			- measurement_id
			- product_id nullabe (products.id)
			- product_batch_id nullabe
			- state

		### StockTakingSession --- Physically counting the real quantity of products in the location and comparing it with the quantity recorded in the ERP system.
			- id
			- uuid
			- barcode	
			- name -- January Warehouse Stock Count
			- document_id
			- location_id
			- started_at
			- completed_at
			- conducted_by --- a person who taking the session from users table 
			- approved_by  --- a person who approved taking session from users table 
			- remarks
			- state

		### StockTakingLine --- each product counted during stock taking
			- id
			- uuid
			- stock_taking_session_id
			- product_id                       -- nullable
			- product_batch_id nullabe
			- measurement_id                   -- by which measurement the taking session conducted, use default measurement for inventory operation ????
			- system_quantity
			- counted_quantity
			- difference_quantity             -- contain negative value, and needs adjustment 
			- adjustment_required BOOLEAN
			- reason

		
## 7. Loyalty, Promotion & Pricing Management

	##7.1 Loyalty

		### Tier 
			- id 
			- name             -- Tier name (Silver, Gold, Platinum)
			- icon
			- color 
			- entity_id -- nullable but entity can define their Tier
			- status_lookup_value_id --- pending, approved_for_entity, approved_for_all, reject

		### LoyaltyTier --- Defines loyalty levels configured per entity.
			- id (PK)     
			- tier_id          ---tier 
			- entity_id        -- Specific owner ID
			- min_points       -- Minimum points required to enter this tier
			- max_points       -- Maximum points allowed in this tier (NULL = unlimited)
			- state            -- active / inactive

		### CustomerLoyaltyAccount --- Stores each customer’s current loyalty status.
			- id
			- uuid
			- code                 -- loyality-access or apply madregiya pin                       
			- customer_id          -- Customer owning this loyalty account
			- entity_id            -- if loyality is for entity
			- loyalty_tier_id      -- Current tier of the customer
			- total_points         -- Total earned points (lifetime)
			- available_points     -- Points currently usable (after expiration & redemption)
			- expired_points       -- Total expired points
			- state                -- active / inactive
			- updated_at           -- Last points update timestamp

		### LoyaltyPointLedger ????
			- id
			- uuid
			- customer_loyalty_account_id  -- Reference to customer loyalty account
			- type_lookup_value_id         -- EARN | REDEEM | EXPIRE | ADJUST
			- points                       -- Positive (earn) or negative (redeem/expire)
			- document_id                  -- reference document to earn or redeem .. ???
			- expiry_date                  -- When these points expire (NULL = never expires)
			- description                  -- Explanation of transaction

		### LoyaltyRule --- Defines how customers earn loyalty points.
			- id (PK)    
			- name                 -- rule name
			- entity_id            -- entity
			- currency_id          -- Currency used for calculation (ETB, USD)
			- type_lookup_value_id -- PER_AMOUNT | PER_PRODUCT | PER_CATEGORY | PER_GROUP
			- amount_base          -- Base spending amount (e.g., 100 ETB)
			- points_per_amount    -- Points earned per amount_base 
			- product_id           -- Optional: specific product rule
			- item_category_id     -- Optional: category rule
			- product_group_id     -- Optional: group rule
			- start_date           -- Rule activation date
			- end_date             -- Rule expiration date
			- state                -- active / inactive

		### LoyaltyConversionRule
			- id
			- entity_id           -- entity
			- currency_id         -- Currency for redemption
			- type_lookup_value_id -- MONEY | PRODUCT
			- point_value         -- Value of 1 point in currency (e.g., 1 point = 0.1 ETB)
			- product_id          -- If PRODUCT redemption (gift item)
			- points_required     -- Points required to redeem product
			- start_date          -- Rule activation date
			- end_date            -- Rule expiration date
			- state               -- active / inactive

		### LoyaltyRedemption
			- id
			- customer_loyalty_account_id  -- Customer performing redemption
			- conversion_rule_id           -- Applied conversion rule
			- points_used                  -- Points consumed
			- redeemed_value               -- Monetary value or product equivalent
			- document_id                  -- reference document to earn or redeem .. ???
			- status                       -- pending | completed | cancelled

	##7.2 Price

		### price_lists --- Defines pricing strategies and who they apply to.
			- id
			- uuid  
			- code                            ---  short code for pricing
			- name                            -- Price list name (Retail, VIP, Promotion) Abebe's price 
			- description                     -- Optional explanation
			- owner_entity_id                 -- price owner       
			- currency_id (FK) 	              -- Currency used for pricing
			- loyalty_tier_id (nullable FK)   -- Applied automatically for loyalty tier
			- customer_id (nullable FK)       -- Specific customer contract pricing
			- customer_group _id              -- retail, wholesale
			- buyer_entity_id (nullable FK)   -- Corporate/company contract pricing, Branch-specific pricing
			- start_date ()                   -- Promotion start date
			- end_date (nullable)             -- Promotion expiry date
			- priority INTEGER DEFAULT 1      -- Higher value overrides lower priority, it is not from form so that calculated from other price lists.
			- is_base BOOLEAN DEFAULT FALSE   -- (only one allowed active price list per entity) - Default system price list
			- state BOOLEAN                   -- Enables/disables price list

		### PriceListItem --- Defines product pricing rules inside a price list. it may come from inventory operation price during stock in by defualt price list ..
			- id (PK) 
			- uuid
			- price_list_id (FK)          -- Parent price list
			- product_id (FK)             -- Product being priced slk
			- measurement_id (FK)         -- Unit of sale (Piece, KG, Carton, der)
			- min_quantity DECIMAL        -- Minimum quantity for rule activation .. by default 1 for salling items 
			- max_quantity (nullable)     -- Maximum quantity (NULL = unlimited) 
			- lookup_value_id             -- FIXED | DISCOUNT | MARGIN
			- value DECIMAL               -- Price or percentage depending on type
			- standard_cost nullable      --  Cost used for margin calculation / pricing_type MARGIN ... it comes from inventory valuations table by calculating valuation based on costing rule
			- state 

	##7.3 Promotion Management -- Dynamic campaign logic

		### Promotion --- promotion header / Defines the campaign.
			- id
			- uuid
			- name  
			- code nullable --- used for prom code one 
			- entity_id
			- lookup_value_id -- BUY_X_GET_Y, SPEND_THRESHOLD_GIFT, CATEGORY_DISCOUNT, PRODUCT_DISCOUNT, INVOICE_DISCOUNT, PROMO_CODE
			- code            -- null if lookup_value_id is not PROMO_CODE
			- start_date
			- end_date
			- priority -- if multiple match for one customer we give for the higher priority
			- state
			- customer_count null -- if it is null for all customers either for customer 

		### PromotionCondition -- Defines WHEN rule applies.
			- id
			- uuid
			- promotion_id
			- lookup_value_id  --- MIN_QUANTITY, MIN_AMOUNT, PRODUCT,GROUP, CATEGORY, BRAND
			- brand_id -- specific brand
			- product_id -- specific product
			- product_group_id --- product group
			- item_category_id -- product category
			- min_value  -- required quantity or total amount to get reward
			- is_required
			- state

		### PromotionReward -- Defines WHAT customer gets.
			- id
			- uuid
			- promotion_id -- promotin_condition_id
			- reward_type -- FREE_PRODUCT, DISCOUNT_PERCENT, DISCOUNT_AMOUNT
			- product_id -- gift item or product 
			- typelookup_value_id         -- FIXED | DISCOUNT
			- value DECIMAL               -- Price or percentage depending on type
			- reward_quantity -- gift quantity
			- state

## 8. Tax & Product Tax Management

	###8.1 Tax

		### TaxPolicy
			- id
			- uuid
			- name                -- VAT Proclamation No 285/2002
			- effective_from
			- effective_to null
			- state

		### TaxType
			- id
			- uuid
			- code        --TOT, VAT, EXCISE, SURTAX, WHT,
			- name
			- holdable    --- to show taxhold rate form
			- state

		###  TaxRate
			- id
			- uuid 
			- harmonization_code nullable for Excise
			- tax_type_id (tax_types.id)
			- rate_percent      --0 15, 20, 10, Ex => null, WHT-3..
			- holdable --- to show hold rate input during sales 
			- state

		###  TaxHoldRate
			- id 
			- uuid
			- tax_type_id (tax_types.id)
			- rate_percent      -- 7.5% for government 
			- state

		### TaxRatePolicy
			- id
			- uuid
			- tax_rate_id (tax_rates.id)
			- tax_policy_id (tax_policies.id)
			- start_date
			- end_date
			- state

		###  WithholdRule
			- id 
			- uuid
			- lookup_value_id --- ('goods','service') 
			- minimum_holdable
			- state

		### WithholdPolicy
			- id
			- uuid
			- tax_policy_id
			- withhold_rule_id  
			- start_date
			- end_date
			- state

	###8.2 ProductTax

		### ProductTaxRate --- Links product to applicable tax rates, Multiple taxes per product
			- id
			- uuid
			- product_id 
			- tax_rate_id
			- state

## 9. Sales Management -- Return & Recall, POSConfigration

	##9.1 POSConfigration

	##9.1 Return & Recall

		### SalesReturn	
			- id
			- uuid
			- name
			- barcode
			- document_id	-- Sales Return Voucher SR-001, SR-0002 Customer returns items from INV-001, RET-0002 → Partial return
			- customer_id -- who returns
			- return_type_lookup_value_id -- ('return','refund')
			- return_reason_lookup_value_id -- ('damage','expired')-- why returned
			- return_date -- when returned
			- total_amount -- calculated refund
			- status_lookup_value_id -- ('draft','approved','completed','cancelled')
			- created_by
			- state

		### SalesReturnProduct
			- id
			- uuid
			- sales_return_id -- parent
			- invoice_item_id -- original sale line 
			- product_id
			- product_batch_id (nullable)
			- quantity
			- measurement_id
			- action_lookup_value_id -- ('restock','waste','repair') -- it affect our stock based on action, if it is restock add our stock by qunatity
			- condition_lookup_value_id -- ('good','damaged','expired')
			- refund_amount
			- state

		### ProductRecall -- Seller Initiated in case of product get defects ,  notify to all customer and make invoice_item status 'recall'
			- id
			- uuid
			- recall_number -- ("REC-0001")
			- product_id
			- product_batch_id (nullable)
			- reason_lookup_value_id -- reason for recall .. damage
			- scope_lookup_value_id -- ('batch','product','all')
			- description
			- sales_at
			- start_date
			- end_date
			- status -- ('active','closed')

		### ProductRecallExecution
			- id
			- uuid
			- recall_id
			- customer_id
			- reference_invoice_id
			- product_id
			- product_batch_id
			- quantity_sold
			- quantity_returned
			- status -- ('pending','partial','completed')
			- action_taken -- ('refund','replace','repair')
			- State

	##9.2 POSConfigration

		### POSProfile
			- id
			- uuid
			- entity_id                 -- FK → Entity.id (shop level)
			- name                      -- "Main POS", "Restaurant POS"
			- ui_mode                   -- retail | hospitality | hybrid
			- location_id               -- fallback location for direct sales
			- state                     -- active | inactive

		### POSFeature
			- id
			- uuid
			- code                      -- TABLE, KOT, BARCODE, CART, QR
			- name
			- category                  -- UI | OPERATION | PAYMENT
			- state

		### POSProfileFeature
			- id
			- uuid
			- pos_profile_id            -- FK → POSProfile.id
			- feature_id                -- FK → POSFeature.id
			- is_enabled                -- TRUE / FALSE
			- config                    -- JSON (optional)

		### MenuProductCategory -- for hospitality products
			- id
			- uuid
			- code --- 1 
			- name -- Food, Bevarage, Pastry, Combo, Bundle
			- color
			- entity_id
			- state

		### MenuProductCategoryProduct
			- id
			- uuid
			- product_id 
			- Menu_product_category_id
			- state

		### PreparationStation -- Represents production units (Kitchen, Bar, Pastry)
			- id 
			- name -- station name (e.g., "Main Kitchen", "Bar")
			- code -- short code (e.g., "KITCHEN", "BAR")
			- description -- details (e.g., "Handles hot food")
			- printer_id nullable -- auto-print routing 
			- display_screen_id nullable -- kitchen display mapping 
			- entity_id -- branch reference
			- location_id -- where stock is consumed/produced
			- state 

		### ProductRouting
			- id
			- product_id -- Burger
			- preparation_station_id -- Kitchen
			- state

		### TableZone
			- id 
			- name -- ("Indoor","Outdoor","VIP","Rooftop", "Garden")
			- entity_id -- each branch defines its own zones
			- color -- UI color
			- state

		### DiningTable  -- A physical seat/resource that customers occupy and that the system must track in real time
			- id
			- uuid
			- name -- table label ("T1","VIP-01")
			- entity_id -- branch reference
			- capacity -- seats (2,4,6)
			- table_zone_id -- ("Indoor","Outdoor","VIP")
			- satus_lookup_value_id -- ("available","occupied","reserved","cleaning","out_of_service")
			- state

		### TableReservation 
			- id
			- uuid
			- table_id -- table reference
			- customer_id -- register customer if it is not exist on our customer 
			- reservation_time -- time
			- guest_count -- number of guests
			- status_lookup_value_id -- ("reserved","arrived","cancelled","completed")
			- notes -- extra info

		### Order
			- id
			- uuid
			- order_number -- ("ORD-0001")
			- pos_profile_id -- Terminal that created the order
			- entity_id -- branch reference
			- table_id -- dining table
			- customer_party_id  -- FK → Party.id (nullable for walk-in)
			- customer_name       -- snapshot name (walk-in)
			- customer_phone      -- snapshot phone
			- type_lookup_value_id -- ("dine_in","takeaway","delivery")
			- status_lookup_value_id -- ("draft","confirmed","in_progress","served","completed","cancelled")
			- waiter_id -- staff
			- number_of_guests -- guest count
			- running_kot_sequence -- incremental counter for KOT batches / Order of preparation matters / ORDER of batches INSIDE the same order / belongs to ONE order only
			- notes -- special instructions
			- opened_at -- start time
			- closed_at -- end time

		### OrderStatus 
			- id
			- order_id
			- status_lookup_value_id

		### OrderItem 
			- id
			- order_id -- parent order
			- product_id -- product reference
			- quantity -- total ordered quantity 2
			- sent_quantity -- quantity already sent to kitchen (CRITICAL) 1
			- unit_price -- price per unit
			- discount -- discount value
			- notes -- instructions
			- status_lookup_value_id -- ("pending","partial","sent","served","cancelled")
			- parent_item_id nullabe -- combo reference
			- state

		### OrderItemStatus 
			- id
			- order_id
			- status_lookup_value_id

		### OrderItemModifier
			- id
			- order_item_id -- parent item Pizza
			- product_modifier_item_id
			- measurement_id
			- quantity -- amount
			- unit_price -- price per unit for extra
			- discount nullabe -- discount value
			- state

		### KOT (Kitchen Order Ticket) 
			- id
			- uuid
			- kot_number -- ("KOT-0001")
			- order_id -- linked order
			- preparation_station_id -- station
			- kot_sequence -- batch number per order (1,2,3...)
			- status_lookup_value_id -- ("pending","preparing","ready","served","cancelled")
			- created_at -- created time
			- prepared_at -- completed time
			- served_at -- served time

		### KOTStatus 
			- id
			- kot_id
			- user_id
			- status_lookup_value_id
		
		### KOTItem (Snapshot Execution Layer)
			- id
			- kot_id -- parent KOT
			- order_item_id -- source order item
			- product_variant_id -- snapshot of product (CRITICAL)
			- quantity -- quantity sent in this batch (CRITICAL)
			- cancelled_quantity -- cancelled after sending
			- notes -- snapshot notes
			- status_lookup_value_id -- ("pending","preparing","ready","served","cancelled", void)

		### KOTItemStatus?
			- kot_item_id
			- status_lookup_value_id

## 10.  
	-- Classes
	### DocumentType 		-- Credit Note, Debit Note, Sales Invoice...
	### InvoicePaymentMode 	-- Advance, Cash and Credit
	### ReceiptPaymentMode  -- Cash, Card, Bank...
	### PaymentCoverage		-- FULL and PARTIAL
	### CancelReasonCode	-- Canceled, Duplicate, Mistake and Other
	### ReceiptType			-- SalesReceipt
	### TransactionType		-- B2B, B2C, B2G, G2B, G2C
	### ID Type				-- KID (Kebele ID), NID (National ID)

	### Invoice
		id
		uuid
		invoice_hash	-- A unique hash given from our system for that invoice
		file			-- Generated Invoice File
		customer_info json({'name': 'Qelem Meda', 'tin': '0045000923'})	--
		order_id -- add order_id if it is hospitality or mixed mode

		document_no			-- Sequential Document used when registering the invoice in EIMS
		payment_mode		-- Cash, Advance, Credit
		transaction_type	-- Cash, CHEQUE, CPO...

		wht				-- The Withholding Amount for both Goods and Service in the current invoice
		hold			-- SUM (invoice_items.hold) - The amount hold by the buyer eg. VAT 7.5% for Government entitys
		excise_value	-- SUM (invoice_items.excise_value) - The Total excise amount aggrigated from the invoice_items
		discount		-- The Total discount given aggrigated from the invoice_items
		total_tax		-- SUM (invoice_items.total_tax) - The Total tax including the VAT and EXCISE
		pre_tax_amount	-- SUM (invoice_items.pre_tax_amount)
		total_amount	-- SUM (invoice_items.total_amount) - this is also the taxable amount for excise tax
		taxable_amount_vat	-- SUM (invoice_items.taxable_amount_vat)
		post_tax_price		-- SUM (invoice_items.post_tax_price)
		paid_amount			-- The total amount paid
		wht_tax_rate_id		-- WHT Tax Rates like 3%, 30%
		paid_amount

		irn
		ack_date
		exchange_rate
		conversation_id
		status
		locked				-- The invoice will be locked if it is in a middle of transcation to restrict it from being altered

		user_id
		invoice_id			-- If the current invoice is one of (Credit Note, Debit Note, Interim and Final) it needs a reference document
		cashier_id
		customer_id 
		currency_id
		sales_person_id
		buyer_entity_id
		seller_entity_id

	### InvoiceDetail
		invoice_id
		status_code				-- The status code returned from EIMS
		message					-- The message receipt from EIMS
		invoice_signature		-- The invoice signature received from EIMS
		signed_qr				-- A signed qr code received from EIMS
		signed_invoice			-- A signed invoice received from EIMS

		manual_invoice_no		-- The manual invoice number if any
		previous_irn			-- The previous invoice irn generate 
		parameters				-- The parameters used to send the request to EIMS
		cancel_parameters		-- The cancel parameter used to send the request to EIMS if the invoice is canceled
		id_no					-- The ID No of the user who received the invoice (not required if organiztion)
		id_type					-- The ID Type of the user who received the invoice (required and can not be null)
		document_date			-- The Date the document is generated
		document_reason			-- The reason the document is generated (Required for EIMS)
		document_type			-- The document type like (SalesInvoice, CreditNote, DebitNote, Proforma)

	### InvoiceItem
		id
		invoice_id
		session_code --- Allows the sales person to initiate multiple tabs incase one or more transactions becomes slow
		product_variant_id nullable
		product_detail json ({ 'name': 'Product Name' })

		line_number		-- Assigned when sent to EIMS system
		quantity
		unit_price
		discount_type
		discount

		hold 			-- VAT 7.5%
		excise_value	
		total_tax		-- (VAT15%, VAT0, VATEX) + excise_value
		pre_tax_amount	-- (quantity * unitPrice) - discount
		total_amount	-- (quantity * unitPrice)
		taxable_amount_vat	-- (taxable_amount_ext - discount)
		pre_tax_amount_with_discount	-- (pre_tax_amount + discount)
		post_tax_price				-- (pre_tax_amount + total_tax)

		measurement_id
		product_variant_history_id

		is_promotion BOOLEAN
		is_extra BOOLEAN 		-- If the product is not a direct sales instead its an extra addition like (Extra Cheese)

	### InvoiceItemTax (This table is needed)
		invoice_item_id
		hold			-- The amount hold on that tax if the buyer can hold
		total_tax		-- The total amount of tax 
		after_tax		-- The total amount after tax
		before_tax		-- The taxable amount for that tax type

		tax_rate_id			(TaxRate.id)
		tax_hold_rate_id	(TaxHoldRate.id)

	### SalesInvoicePromotion
		invoice_id
		invoice_item_id (nullable)
		promotion_id nullable

	### SalesReceipt
		receipt_hash	-- A unique hash given from our system for that invoice

		rrn		-- Receipt Reference Number from EIMS
		qr		-- Signed QR Code from EIMS
		file	-- Receipt File Generated in this system
		receipt_number	-- Receipt Number assigned in this system
		document_no		-- A Sequential Number assigned upon EIMS Registration
		reason			-- Reason for the Receipt generation
		receipt_date	-- The Date the receipt is generated
		receipt_type	-- Receipt Type for now its (Sales Receipt) Will be sent to EIMS
		manual_receipt_number	-- Manual Receipt Number if any
		post_tax_price			-- Post Tax Price of the invoices the receipt is generated from
		wht						-- The WHT amount of the invoices the receipt is generated from
		hold					-- The withhold amount from then invoices
		collected_amount		-- The Current collected amount using this receipt
		discount				-- The Total Discount given in the invoices
		cpo_number				-- CPO Number if the payment mode is CPO
		cheque_number			-- Cheque Number if the payment mode is CHEQUE
		exchange_rate			-- The exchange_rate if any other currency than ETB is used when the transaction happened
		payment_provider		-- The payment provider (Bank etc) this should from a list registered in EIMS
		payment_mode			-- Payment Mode (CASH, CPO, CHEQUE...)
		account_number			-- The Account number if it is a transfer
		transaction_number		-- The Transaction Number used in the transaction if any
		other_payment_provider	-- If other payment providers used
		parameters			-- Parameter used to send the Receipt Registration

		user_id
		currency_id				-- The Currency ID used like (ETB, USD, EUR)
		entity_id

	### ReceiptInvoice
		invoice_id
		sale_receipt_id
		paid_amount			-- The amount paid for that invoice when the receipt is generated 
		remaining_amount	-- The remaining amount after the current payment

	### WithholdReceipt
		invoice_id			-- The invoice in which the Withhold is being issued
		rrn					-- A unique hash received from EIMS upon registration
		qr					-- A scannable QR Code received from EIMS upon registration
		file				-- The Receipt file generated from our system
		receipt_number		-- A unique sequencial number with prefix / suffix assigned by our system
		document_no			-- A sequential number assigned for the withhold receipt 
		wht					-- SUM(WithholdReceiptDetail.`wht`) - The amount being held
		pre_tax_amount		-- SUM(WithholdReceiptDetail.`pre_tax_amount`) - The pretax amount which is withholdable
		reason				-- The reason for the withhold (needed when the receipt is sent for registration on EIMS)
		manual_receipt_number	-- The manual receipt number if any

	-- This table is needed in case we sell 
	-- different product types (goods and services)
	-- Otherwise we need to add the `withhold_rule_id` column to WithholdReceipt
	### WithholdReceiptDetail 
		wht					-- The amount being held
		pre_tax_amount		-- The pretax amount which is withholdable

		user_id	
		withhold_rule_id		-- The Tax rate applied (for goods and services) and the holdable amount at that point in time
		withhold_receipt_id

	### InvoiceFromOutside
		irn				-- The IRN of that invoice
		invoice_hash	-- A unique hash given by our system (Used to create a show link for our invoices)
		withhold_file	-- A withholding file if the withhold can be generated from our system
		can_withhold	-- If a withholding is allowed for this invoice
		pre_tax_amount	-- The pre tax amount
		wht				-- The wihhold amount if any
		exchange_rate	-- Exchange rate to birr for the invoice currency

		parameters				-- The Parameters of the invoice received from EIMS
		withhold_parameters		-- The Withhold Parameters of the invoice received from EIMS
		
		locked 					-- The invoice will be locked if it is in a middle of transcation to restrict it from being altered
		user_id
		branch_id				-- The branch associated with this invoice
		currency_id				-- The Currency

		wht_tax_rate_id (TaxRate.id) 	-- If withhold is required for this invoice

## POS Microservice / Module
	### EntityCredential
		system_type
		system_number
		system_version
		api_key
		client_id
		client_secret
		certificate
		private_key
		previous_irn
		document_no
		invoice_count
		receipt_count
		
		user_id
		entity_id
		state

	### EntityAccessToken
		expores_in
		user_agent
		access_token
		refresh_token
		encryption_key

		user_id
		entity_credential_id

	### PosInvoice
		invoice_id

		locked
		parameters
		cancel_parameters
		response

		user_id
		entity_id
		seller_entity_address_id			-- The seller entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)
		seller_entity_address_id		-- The seller entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)
		buyer_entity_address_id				-- The buyer entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)
		buyer_entity_address_id		-- The buyer entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)

	### PosSalesReceipt
		sales_receipt_id

		locked
		parameters
		response

		user_id
		seller_entity_address_id			-- The seller entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)
		seller_entity_address_id		-- The seller entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)
		buyer_entity_address_id				-- The buyer entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)
		buyer_entity_address_id		-- The buyer entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)

	### PosWithholdReceipt
		sales_receipt_id

		locked
		parameters
		response

		user_id
		seller_entity_address_id			-- The seller entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)
		seller_entity_address_id		-- The seller entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)
		buyer_entity_address_id				-- The buyer entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)
		buyer_entity_address_id		-- The buyer entity address history at that point in time (Region, Zone, Woreda, Kebele, Locality)

	### PosInvoiceHistory (Exact Copy)
	### PosSaleReceiptHistory (Exact Copy)
	### PosWithholdReceiptHistory (Exact Copy)




### PartyAddress
	id               
	party_id           
	country     -- country name
	region      -- region name
	city        -- city
	sub_city    -- sub city
	woreda      -- woreda
	kebele      -- kebele
	is_primary  -- main address
	state       -- active

### PartyContact
	id               
	party_id           
	type        -- phone, email, pobox, fb
	value       -- actual contact
	is_primary  -- primary flag
	state       -- active