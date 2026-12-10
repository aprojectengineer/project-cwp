-- Seed 20 construction demo jobs for CWP portal demonstration
-- Run after schema.sql + schema-auth.sql + migration-auth-sessions.sql

INSERT INTO jobs (title, company, city, state, pay, trade, qualification, location_type, job_type, verified, benefits) VALUES
('Site Engineer', 'L&T Construction', 'Kochi', 'Kerala', '₹45,000 / month', 'Civil', 'B.Tech Civil', 'Site', 'Full-time', true, '["PF/ESIC","Accommodation","Food"]'),
('Mason', 'Shapoorji Pallonji', 'Thrissur', 'Kerala', '₹900 / day', 'Mason', 'ITI Mason / Experience', 'Site', 'Daily-wage', true, '["PF/ESIC","Accommodation","Food"]'),
('Electrician', 'Tata Projects', 'Bengaluru', 'Karnataka', '₹28,000 / month', 'Electrician', 'ITI Electrician', 'Site', 'Full-time', true, '["PF/ESIC","Accommodation"]'),
('Plumber', 'Sobha Limited', 'Kochi', 'Kerala', '₹850 / day', 'Plumber', 'ITI Plumber', 'Site', 'Contract', true, '["PF/ESIC","Food"]'),
('Carpenter', 'Prestige Group', 'Chennai', 'Tamil Nadu', '₹1,000 / day', 'Carpenter', 'ITI Carpenter', 'Site', 'Daily-wage', true, '["PF/ESIC","Accommodation","Food"]'),
('Welder', 'JSW Infrastructure', 'Mangaluru', 'Karnataka', '₹1,100 / day', 'Welder', 'ITI Welder', 'Site', 'Contract', true, '["PF/ESIC","Accommodation"]'),
('Fitter', 'Larsen & Toubro', 'Hyderabad', 'Telangana', '₹32,000 / month', 'Fitter', 'ITI Fitter', 'Site', 'Full-time', true, '["PF/ESIC","Accommodation","Food"]'),
('Painter', 'DLF', 'Gurugram', 'Haryana', '₹750 / day', 'Painter', 'Experience', 'Site', 'Daily-wage', true, '["PF/ESIC"]'),
('Helper', 'Simplex Infrastructures', 'Kollam', 'Kerala', '₹600 / day', 'Helper', 'No formal', 'Site', 'Daily-wage', true, '["Food"]'),
('Architect', 'HCP Design', 'Ahmedabad', 'Gujarat', '₹55,000 / month', 'Architecture', 'B.Arch', 'Office', 'Full-time', true, '["PF/ESIC"]'),
('BIM Modeller', 'AECOM India', 'Bengaluru', 'Karnataka', '₹48,000 / month', 'BIM', 'Diploma + Revit', 'Office', 'Full-time', true, '["PF/ESIC"]'),
('Quantity Surveyor', 'Turner & Townsend', 'Mumbai', 'Maharashtra', '₹42,000 / month', 'Quantity Surveyor', 'Diploma Civil / QS', 'Site+Office', 'Full-time', true, '["PF/ESIC","Accommodation","Food"]'),
('Site Supervisor', 'Brigade Group', 'Mysuru', 'Karnataka', '₹30,000 / month', 'Civil', 'Diploma Civil', 'Site', 'Full-time', true, '["PF/ESIC","Accommodation","Food"]'),
('Crane Operator', 'L&T', 'Kochi', 'Kerala', '₹1,200 / day', 'Crane', 'ITI + Licence', 'Site', 'Contract', true, '["PF/ESIC","Accommodation","Food"]'),
('Safety Officer', 'Adani Infra', 'Ahmedabad', 'Gujarat', '₹35,000 / month', 'Safety', 'Diploma Safety', 'Site', 'Full-time', true, '["PF/ESIC","Accommodation","Food"]'),
('Structural Engineer', 'Arup India', 'Mumbai', 'Maharashtra', '₹55,000 / month', 'Civil', 'M.Tech Structural', 'Office', 'Full-time', true, '["PF/ESIC","Accommodation","Food"]'),
('Interior Designer', 'Livspace', 'Kochi', 'Kerala', '₹36,000 / month', 'Architecture', 'B.Des', 'Office', 'Full-time', true, '["PF/ESIC","Accommodation","Food"]'),
('Tile Mason', 'Kajaria Projects', 'Kollam', 'Kerala', '₹850 / day', 'Mason', 'ITI Mason', 'Site', 'Daily-wage', true, '["PF/ESIC","Accommodation","Food"]'),
('Bar Bender', 'Simplex Infra', 'Kochi', 'Kerala', '₹800 / day', 'Bar Bender', 'ITI', 'Site', 'Daily-wage', true, '["PF/ESIC","Accommodation","Food"]'),
('Project Manager - Civil', 'Godrej Properties', 'Pune', 'Maharashtra', '₹75,000 / month', 'Civil', 'B.Tech + 5y', 'Site+Office', 'Full-time', true, '["PF/ESIC","Accommodation","Food"]')
ON CONFLICT DO NOTHING;
