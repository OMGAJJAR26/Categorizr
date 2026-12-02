-- Categorizr user feedback (same MySQL database as tbl_user).
-- Written by POST /userfeedback/addFeedback, read by GET /userfeedback/getFeedbackStatus.
-- Times are UNIX seconds, like the other Categorizr tables.

CREATE TABLE IF NOT EXISTS `tbl_user_feedback` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `fk_user_id` VARCHAR(64) NOT NULL COMMENT 'Categorizr user id (tbl_user.id), taken from the access token',
  `rating` TINYINT UNSIGNED NOT NULL COMMENT '1 (worst) to 5 (best)',
  `rating_label` VARCHAR(16) NOT NULL COMMENT 'Bad, Poor, Okay, Good or Excellent',
  `message` VARCHAR(500) DEFAULT NULL COMMENT 'Optional text from the user, trimmed, max 500 characters',
  `receipt_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Saved receipts the user had when answering',
  `platform` VARCHAR(16) NOT NULL DEFAULT 'web' COMMENT 'web, ios or android',
  `submitted_at` BIGINT DEFAULT NULL COMMENT 'Time on the user device (UNIX seconds)',
  `created_at` BIGINT NOT NULL COMMENT 'Time the server saved it (UNIX seconds)',
  PRIMARY KEY (`id`),
  KEY `idx_user_created` (`fk_user_id`, `created_at`),
  KEY `idx_rating` (`rating`),
  KEY `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- getFeedbackStatus: has this user answered, and what was the latest answer?
-- SELECT rating, created_at FROM tbl_user_feedback WHERE fk_user_id = ? ORDER BY created_at DESC LIMIT 1;
--   no row  -> { "submitted": false }
--   one row -> { "submitted": true, "rating": <rating>, "submittedAt": <created_at> }

-- Looking at the feedback (for the team):
-- SELECT rating, COUNT(*) FROM tbl_user_feedback GROUP BY rating;
-- SELECT created_at, fk_user_id, rating, rating_label, message FROM tbl_user_feedback ORDER BY created_at DESC LIMIT 50;
