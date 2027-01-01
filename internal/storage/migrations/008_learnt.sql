-- The letter that a round of Learn finished, '' for none. Rounds from before do
-- not say it.
ALTER TABLE rounds ADD COLUMN learnt TEXT NOT NULL DEFAULT '';
