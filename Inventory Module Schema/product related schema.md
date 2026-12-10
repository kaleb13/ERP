## 4. Product & Item Management
	### Brand -- customer request bimeta??
		id
		uuid
		name
		code
		description (nullable)
		logo_url (nullable)
		entity_id (nullable)  -- if you allow custom brand per tenant
		status
		state BOOLEAN 
		
	### Measurement Category --- measurement category .
		name -- like mass, tempreture, current, liquid
		state

	### Measurement --- list of possible measurement .
		id
		uuid
		name            (Kilogram, Piece, Liter)
		name_plural     (Kilograms, Piecies, Liters)
		symbol          (kg, pcs, l)
		measurement_category_id
		has_decimal_support --- boolean to check the measurement accept decimal values or not
		code --- unique 3 digit string to communicate with EIMS(Electronic invoicing management system)
		status --- pending, active, inactive

	 ### measurement_conversions --- Universal unit relationships across system, NOT packaging. Defines conversion rules between measurements. its physics
		id
		from_measurement_id (measurements.id)
		to_measurement_id   (measurements.id)
		conversion_rate (number of TO-units that make up one FROM-unit)
		user_id
		state

	### ItemCategory --- Hierarchical categorization of items.
		id
		name
		code 
		level
		is_group -- if it is true  not avialiabe in item register category dropdown list
		parent_id (item_categories.id, nullable)
		state

	### Item --- Generic definition of what is being sold or consumed.
		id
		uuid
		name
		item_category_id (item_categories.id)
		item_type ('goods','service') -- class
		status -- pending, active, deactive

	### ItemCategoryBrand 
		brand_id
		item_category_id
		state

	### ItemMeasurements --- Possible item measurements
		item_id
		measurement_id
		state

	### ProductGroup --- Sales filtering, POS quick buttons, Reports, Discounts, Category analytics
		id
		name
		level
		entity_id ??? -- for which entity this belongs
		parent_id (productGroups.id, nullable)
		is_group -- if it is true  not avialiabe in product register product group dropdown list
		state

	### Product --- Organization based product list .
		id
		uuid
		code
		name
		color --- for easy access during sale
		item_id (items.id)
		entity_id
		product_type --- Direct Sale, Bundle, Combo
		registration_type -- is the product for sales, purchase or for both -- class
		is_fixed_asset  BOOLEAN
		has_serial_number  BOOLEAN
		has_warranty  BOOLEAN
		has_variant  BOOLEAN
		is_for_all_variants BOOLEAN --- the properties here applied to all variants under this product 
		is_tax_included BOOLEAN --- set price with tax or without tax 
		track_stock BOOLEAN --- Should this product affect inventory?
		track_batch BOOLEAN --- Do we track lot/batch for this product?
		track_expiry BOOLEAN --- Does this product expire?
		is_transferable BOOLEAN ---
		costing_rule --- to give spesfic consting rule per product
		state

	### ProductBrand
		brand_id
		product_id
		state

	### ProductMeasurement --- Possible product measurement
		product_id (products.id)
		measurement_id (measurements.id)
		state

	### ShopProduct --- to know products sold in a spesfic shope
		entity_id
		product_id
		state
	
## 5.Pos Specific Management
    ### ProductAttribute --- Defines configurable attributes for both pos types .
		id (PK)                 
		name                         -- Size, Color, Flavor, Temperature, Gender 
		input_type                   -- text | number | boolean
		state 

    ### ProductAttributeValue --- Allowed values for an attribute.
		id (PK)
		product_attribute_id (FK)
		value                        -- Small, Medium, Large, XL / Red / Blue, Male, Female
		sort_order
		state

    ### ProductVariant  -- for retail / recipes for hospitality, Stockable or sellable product variations.
		id
		uuid
		sku                     -- internal sellable code TSRM
		barcode                 -- scanned identity
		brand_id (FK brands.id) 
		product_id (FK)         -- Parent product / Menu item (Pizza, Juice, Burger),Tishert
		attribute_values json ---  for easily access or cache
		measurement_id ---  BASE INVENTORY UNIT, default_measurement_id
		entity_id ---  Important for specifing pos_type weather its hospitality or retail
		product_group_id (productGroups.id)
		has_ingredient BOOLEAN --- if it is true register ingredients --- like piza has_ingredient == true is_localy_produced == false
		is_localy_produced BOOLEAN --- for localy produced item  --- like paty has_ingredient == is_localy_produced == true
		is_tax_included BOOLEAN --- null if is_for_all_variants true in products table -- set price with tax or without tax 
		track_stock BOOLEAN --- null if is_for_all_variants true in products table -- Should this product affect inventory?
		track_batch BOOLEAN --- null if is_for_all_variants true in products table -- Do we track lot/batch for this product?
		track_expiry BOOLEAN --- null if is_for_all_variants true in products table -- Does this product expire?
		is_transferable BOOLEAN --- null if is_for_all_variants true in products table --
		costing_rule --- null if is_for_all_variants true in products table -- to give spesfic consting rule per product
		state

    ### ProductVariantOption --- Links variant to attribute values.
		id (PK)
		product_variant_id (FK) TSRM
		product_attribute_value_id (FK) 
		state

	### ProductAttributeValue
		product_id
		product_attribute_value_id
		attachment				-- If the attribute value has any image

	### product_variant_ingredients --- What inventory items are consumed to produce ONE menu item for pos hospitality only?
		id (PK)
		menu_product_variant_id   -- the Pizza, Paty variant being produced
		ingredient_product_variant_id --  Flour, Cheese, Tomato, Paty
		quantity_required
		measurement_id (FK)
		waste_percent (nullable)     -- Cooking loss %
		use_alternative BOOLEAN      --  if it is true register on product_variant_ingredient_alternative
		is_optional BOOLEAN          -- Optional ingredient
		state

	### ProductAlternative
		from_product_id
		from_product_variant_id
		
		to_product_id
		to_product_variant_id

     ### product_variant_ingredient_alternative
		id (PK)
		menu_product_variant_ingredient_id   -- the Cheese, Tomato
		product_alternative_id    --  CheeseAlt, TomatoAlt
		quantity_required
		measurement_id (FK)
		waste_percent (nullable)     -- Cooking loss %
		is_optional BOOLEAN          -- Optional ingredient
		state

      ### product_modifiers --- Optional add-ons selectable at POS for pos type hospitality. Which product variant allow which  product variant.
		id
		uuid
		name                  -- Extra cheese, Extra sauce, 
		entity_id		  -- Shop
		state

      ### product_modifier_items --- Optional add-ons selectable at POS for pos type hospitality. Which product variant allow which  product variant.
		id (PK)
		product_modifier_id		  -- Extra cheese
		base_product_variant_id   -- Pizza, Burger
		added_product_variant_id  -- Cheese
		state

	### product_variant_measurements --- Defines how a product variant can be measured and sold. In what units can this product variant be bought, sold, or managed? its business packaging not physics
		id
		product_variant_id (product_variants.id)
		measurement_id (measurements.id)
		-- unit_price ?? get price form price_list_items table
		is_base BOOLEAN --- product variant default measurement
		NB: All stock is stored in base units; all sales are converted to base units before inventory changes.
		state

	### product_variant_measurement_conversion --- get product variant possible conversion rate
		product_variant_id
		measurement_conversion_id
		state

	### WarrantyType
		name
		entity_id ??? -- for which entity this belongs
		description
		state

	### WarrantyTypeHistory
		copy of WarrantyType

	### ProductVariantWarrantyPeriod
		product_variant_id -- nullable
		product_id -- nullable
		warranty_type_id
		days

	### ProductVariantWarranty
		product_variant_id
		warranty_type_history_id
		start_date
		end_date
		state

	### ProductMedia
		id
		product_id
		product_variant_id (null if parent) 
		media_type (image/video, url)
		value
		is_primary --- for display in menue or on the web
		state

	### InventoryPolicy --- feature for procurement
		product_variant_id (FK)  nullable
		product_id nullable
		entity_id ??? -- for which entity this belongs nullable
		location_id  nullable    --- location where the rule applies
		reorder_level	          ---level that triggers reorder
		reorder_quantity          -- recommended purchase quantity
		min_order_quantity        -- not allowed to order quantity less than
		minimum_stock_level	      --- lowest allowed inventory before the system blocks operations.
		maximum_stock_level	      --- maximum storage capacity
		safety_stock	          --- extra stock reserved to protect against uncertainty.emergency level 
		lead_time_days	          --- number of days supplier takes to deliver / supplier lead time
		state
		
## 6. Loyalty & Pricing Management
	### loyalty_tiers --- Defines loyalty levels configured per entity.
		id (PK)     
		entity_id         -- Specific owner ID
		name             -- Tier name (Silver, Gold, Platinum)
		min_points       -- Minimum points required to enter this tier
		max_points       -- Maximum points allowed in this tier (NULL = unlimited)
		state            -- active / inactive

	### customer_loyalty_accounts --- Stores each customer’s current loyalty status.
		id
		uuid
		code -- loyality-access or apply madregiya pin                       
		customer_id          -- Customer owning this loyalty account
		entity_id
		loyalty_tier_id      -- Current tier of the customer
		total_points         -- Total earned points (lifetime)
		available_points     -- Points currently usable (after expiration & redemption)
		expired_points       -- Total expired points
		state                -- active / inactive
		updated_at           -- Last points update timestamp

	### loyalty_point_ledger
		id
		customer_loyalty_account_id  -- Reference to customer loyalty account
		transaction_type             -- EARN | REDEEM | EXPIRE | ADJUST
		points                       -- Positive (earn) or negative (redeem/expire)
		reference_table              -- Source document (invoice, redemption, admin action)
		reference_id                 -- Source record ID
		expiry_date                  -- When these points expire (NULL = never expires)
		description                  -- Explanation of transaction

	### loyalty_rules --- Defines how customers earn loyalty points.
		id (PK)         
		scope                -- Owner entity
		entity_id             -- Organization ID
		currency_id          -- Currency used for calculation (ETB, USD)
		earning_type         -- PER_AMOUNT | PER_PRODUCT | PER_CATEGORY
		amount_base          -- Base spending amount (e.g., 100 ETB)
		points_per_amount    -- Points earned per amount_base 
		product_variant_id   -- Optional: specific product rule
		item_category_id     -- Optional: category rule
		start_date           -- Rule activation date
		end_date             -- Rule expiration date
		state                -- active / inactive

	### loyalty_conversion_rules
		id
		scope               -- Owner entity
		entity_id            -- Organization ID
		currency_id         -- Currency for redemption
		conversion_type     -- MONEY | PRODUCT
		point_value         -- Value of 1 point in currency (e.g., 1 point = 0.1 ETB)
		product_variant_id  -- If PRODUCT redemption (gift item)
		points_required     -- Points required to redeem product
		start_date          -- Rule activation date
		end_date            -- Rule expiration date
		state               -- active / inactive

	### loyalty_redemptions
		id
		customer_loyalty_account_id  -- Customer performing redemption
		conversion_rule_id           -- Applied conversion rule
		points_used                  -- Points consumed
		redeemed_value               -- Monetary value or product equivalent
		reference_table              -- Linked transaction (invoice, order)
		reference_id                 -- Linked record ID
		status                       -- pending | completed | cancelled

	### price_lists --- Defines pricing strategies and who they apply to.
		id
		uuid  
		entity_id -- owner 
		entity_id -- branch,         
		code                 ---  short code for pricing
		name                 -- Price list name (Retail, VIP, Promotion) Abebe's price 
		description          -- Optional explanation
		currency_id (FK) 	-- Currency used for pricing
		loyalty_tier_id (nullable FK)   -- Applied automatically for loyalty tier
		customer_id (nullable FK)       -- Specific customer contract pricing
		customer_type (nullable)        -- Retail, Wholesale, VIP group, 
		entity_id (nullable FK)        -- Corporate/company contract pricing, Branch-specific pricing
		start_date ()-- Promotion start date
		end_date (nullable)  -- Promotion expiry date
		priority INTEGER DEFAULT 1      -- Higher value overrides lower priority
		state BOOLEAN    -- Enables/disables price list
		is_base BOOLEAN DEFAULT FALSE   -- (only one allowed) - Default system price list

	### price_list_items --- Defines product pricing rules inside a price list.
		id (PK)              -- Pricing rule identifier
		price_list_id (FK)   -- Parent price list
		product_variant_id (FK) -- product_variant_id     -- Product being priced slk
		measurement_id (FK)  -- Unit of sale (Piece, KG, Carton, der) de
		min_quantity DECIMAL -- Minimum quantity for rule activation 2de
		max_quantity (nullable)    -- Maximum quantity (NULL = unlimited) 
		pricing_type         -- FIXED | DISCOUNT | MARGIN
							-- FIXED = direct selling price
							-- DISCOUNT = % discount from base price
							-- MARGIN = cost + margin %
		value DECIMAL        -- Price or percentage depending on type
		standard_cost nullable --  Cost used for margin calculation / pricing_type MARGIN
		state 

## 7. Promotion Management -- Dynamic campaign logic
	### promotions --- promotion header / Defines the campaign.
		id
		uuid
		name  
		code nullable --- used for prom code one 
		entity_id
		promotion_type -- class
		start_date
		end_date
		priority -- if multiple match
		state
		customer_count null -- if it is null for all customers either for customer 

	### promotion_conditions -- Defines WHEN rule applies.
		id
		promotion_id
		condition_type --- class
		brand_id -- specific brand
		product_id -- specific product
		product_variant_id -- specific product with specific variant
		product_group_id --- product group
		item_category_id -- product category
		min_value  -- required quantity or total amount to get reward
		is_required
		state

	### promotion_rewards -- Defines WHAT customer gets.
		id
		promotion_id -- promotin_condition_id
		reward_type -- class
		product_variant_id -- gift item
		discount_percent -- % discount
		discount_amount -- fixed discount
		reward_quantity -- gift quantity
		state

## 8. Tax & Classification Management
	### TaxPolicy
		id
		uuid
		name                -- VAT Proclamation No 285/2002
		effective_from
		effective_to null
		state

	### TaxType
		id
		code        --TOT, VAT, EXCISE, SURTAX, WHT,
		name
		state

	###  TaxRate
		id 
		harmonization_code nullable for Excise
		tax_type_id (tax_types.id)
		rate_percent      --0 15, 20, 10, Ex => null, WHT-3..
		state

	###  TaxHoldRate
		id 
		tax_type_id (tax_types.id)
		rate_percent      -- 7.5% for government 
		state

	### TaxRatePolicy
		tax_rate_id (tax_rates.id)
		tax_policy_id (tax_policies.id)
		start_date
		end_date
		state

	###  WithholdRule
		id 
		item_type ('goods','service') -- class
		minimum_holdable
		state

	### WithholdPolicy
		tax_policy_id
		withhold_rule_id  
		start_date
		end_date
		state

	### ProductTaxRate --- Links product to applicable tax rates, Multiple taxes per product
		id
		product_id 
		tax_rate_id
		state
