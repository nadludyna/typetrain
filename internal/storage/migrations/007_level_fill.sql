-- How full Practice's word level was after a round, in %. Rounds from before
-- levels filled have 0.
ALTER TABLE rounds ADD COLUMN fill INTEGER NOT NULL DEFAULT 0;
