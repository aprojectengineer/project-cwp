-- Directory taxonomy seed (from the Business Directory blueprint, section 3).
-- Idempotent (ON CONFLICT DO NOTHING). Run AFTER migration-directory.sql.
-- Seeds categories only. No fake businesses are inserted.

INSERT INTO dir_categories (name, slug, sort_order) VALUES
('Design and consulting professionals','design-consulting',1),
('Builders, developers and contractors','builders-contractors',2),
('Skilled labour and trades','skilled-trades',3),
('Structural and raw materials','structural-materials',4),
('Finishing and interior materials','finishing-materials',5),
('MEP and building services materials','mep-materials',6),
('Exterior, landscape and outdoor','exterior-landscape',7),
('Waterproofing, protection and repair','waterproofing-repair',8),
('Tools, machinery and equipment','tools-machinery',9),
('Software, technology and digital','software-digital',10),
('Logistics and support','logistics-support',11),
('Real-estate ecosystem','real-estate-ecosystem',12)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO dir_categories (name, slug, parent_id, sort_order)
SELECT v.name,
       trim(both '-' from lower(regexp_replace(trim(v.name), '[^A-Za-z0-9]+', '-', 'g'))),
       p.id, 0
FROM (VALUES
 ('Architects','design-consulting'),('Interior designers','design-consulting'),
 ('Landscape architects','design-consulting'),('Structural engineers','design-consulting'),
 ('MEP consultants','design-consulting'),('Quantity surveyors','design-consulting'),
 ('Project management consultants','design-consulting'),('Surveyors','design-consulting'),
 ('Green-building consultants','design-consulting'),('BIM modellers','design-consulting'),
 ('Real-estate developers','builders-contractors'),('Builders and construction companies','builders-contractors'),
 ('Civil contractors','builders-contractors'),('Interior fit-out contractors','builders-contractors'),
 ('Electrical contractors','builders-contractors'),('Plumbing contractors','builders-contractors'),
 ('HVAC contractors','builders-contractors'),('Waterproofing contractors','builders-contractors'),
 ('Flooring and tiling contractors','builders-contractors'),('False ceiling and drywall contractors','builders-contractors'),
 ('Roofing contractors','builders-contractors'),
 ('Masons','skilled-trades'),('Electricians','skilled-trades'),('Plumbers','skilled-trades'),
 ('Carpenters','skilled-trades'),('Painters','skilled-trades'),('Labour contractors and manpower agencies','skilled-trades'),
 ('Cement dealers','structural-materials'),('Steel and TMT dealers','structural-materials'),
 ('Sand and aggregates','structural-materials'),('Bricks and blocks','structural-materials'),
 ('Ready-mix concrete','structural-materials'),
 ('Tiles and flooring','finishing-materials'),('Paints and coatings','finishing-materials'),
 ('Plywood, laminates and veneers','finishing-materials'),('Glass and aluminium windows','finishing-materials'),
 ('Doors and hardware','finishing-materials'),('Kitchens and wardrobes','finishing-materials'),
 ('Electrical wires and switches','mep-materials'),('Plumbing pipes and fittings','mep-materials'),
 ('Sanitaryware and bath fittings','mep-materials'),('Solar and inverters','mep-materials'),
 ('HVAC equipment','mep-materials'),('Fire safety and security systems','mep-materials'),('Lifts','mep-materials'),
 ('Nurseries and plants','exterior-landscape'),('Pavers and outdoor tiles','exterior-landscape'),
 ('Fencing and gates','exterior-landscape'),
 ('Waterproofing products','waterproofing-repair'),('Sealants and adhesives','waterproofing-repair'),
 ('Thermal insulation','waterproofing-repair'),
 ('Construction machinery rental','tools-machinery'),('Power tools and equipment','tools-machinery'),
 ('Scaffolding and shuttering','tools-machinery'),('Safety gear (PPE)','tools-machinery'),
 ('BIM and CAD software','software-digital'),('Material testing labs','software-digital'),('Drone survey','software-digital'),
 ('Transport and tippers','logistics-support'),('Warehousing','logistics-support'),('C&D waste disposal','logistics-support'),
 ('Property valuers','real-estate-ecosystem'),('Home-loan and DSA agents','real-estate-ecosystem'),
 ('Property management firms','real-estate-ecosystem')
) AS v(name, grp)
JOIN dir_categories p ON p.slug = v.grp
ON CONFLICT (slug) DO NOTHING;
