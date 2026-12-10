			(### EntityType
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
			- entity_type_id  identity type like BG, Org, Bra, if it null INDIVIDUAL ???
			- phone         -- primary phone
			- email         -- primary email
			- tin           -- tax identification number (nullable)
			- is_walkin     -- TRUE if temporary/walk-in customer
			- state         -- active, inactive

		### Employee
			- id
			- uuid
			- entity_id -- for which entity this belongs
			- party_id
			- state) [The Entity and Employee and Party: this should be a page in the company setup]

		(### CustomerGroup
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
			- state             -- active, inactive)  [Customer and Customer group should be in the sales module]

		(### supplier
		- id
			- uuid
			- party_id
			- entity_id  -- for which entity this belongs
			- type_lookup_value_id -- local, international
			- lead_time_days   -- delivery lead time
			- state             -- active, inactive) [The Supplier will be a page on the buying module]