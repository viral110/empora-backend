/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function(knex) {
  // 1. Table: companies
  await knex.schema.createTable('companies', (table) => {
    table.string('id', 36).primary();
    table.string('company_name', 255).notNullable();
    table.string('email', 255).notNullable().unique();
    table.string('phone', 20).nullable();
    table.string('password_hash', 255).notNullable();
    table.enum('status', ['unverified', 'active', 'inactive', 'suspended']).defaultTo('unverified');
    table.string('industry_type', 100).nullable();
    table.string('gst_number', 20).nullable();
    table.string('cin_number', 30).nullable();
    table.string('pan_number', 20).nullable();
    table.text('company_address').nullable();
    table.text('company_logo').nullable();
    table.text('gst_certificate').nullable();
    table.text('pan_card_doc').nullable();
    table.text('cin_certificate').nullable();
    table.text('msme_certificate').nullable();
    table.text('address_proof').nullable();
    table.text('director_id_proof').nullable();
    table.boolean('is_first_login').defaultTo(true);
    table.boolean('profile_completed').defaultTo(false);
    table.string('shift_start', 10).defaultTo('09:00');
    table.string('shift_end', 10).defaultTo('18:00');
    table.text('fcm_token').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.timestamp('last_login').nullable();
  });

  // 2. Table: employees
  await knex.schema.createTable('employees', (table) => {
    table.string('id', 36).primary();
    table.string('employee_id', 50).unique().nullable();
    table.string('full_name', 255).notNullable();
    table.string('email', 255).notNullable().unique();
    table.string('phone', 20).nullable();
    table.string('password_hash', 255).notNullable();
    table.enum('role', ['employee', 'contractor']).defaultTo('employee');
    table.enum('employee_type', ['employee', 'contractor']).defaultTo('employee');
    table.decimal('current_ctc', 12, 2).defaultTo(0);
    table.enum('status', ['pending', 'active', 'inactive', 'probation', 'deleted']).defaultTo('pending');
    table.string('company_id', 36).notNullable()
      .references('id').inTable('companies').onDelete('CASCADE');
    table.string('department', 100).nullable();
    table.string('designation', 100).nullable();
    table.string('shift_start', 10).defaultTo('09:00');
    table.string('shift_end', 10).defaultTo('18:00');
    table.text('profile_image').nullable();
    table.string('pan_card', 20).nullable();
    table.string('aadhaar_card', 20).nullable();
    table.text('cv_url').nullable();
    table.boolean('profile_completed').defaultTo(false);
    table.enum('doc_verification_status', ['unverified', 'verified']).defaultTo('unverified');
    table.boolean('is_first_login').defaultTo(true);
    table.integer('sick_allowance').defaultTo(10);
    table.integer('casual_allowance').defaultTo(12);
    table.integer('earned_allowance').defaultTo(15);
    table.text('fcm_token').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    table.timestamp('last_login').nullable();

    // Indexes
    table.index(['company_id'], 'idx_emp_company');
    table.index(['status'], 'idx_emp_status');
    table.index(['email'], 'idx_emp_email');
  });

  // 3. Table: employee_bank_accounts
  await knex.schema.createTable('employee_bank_accounts', (table) => {
    table.string('id', 36).primary();
    table.string('employee_id', 36).notNullable().unique()
      .references('id').inTable('employees').onDelete('CASCADE');
    table.string('account_holder_name', 255).nullable();
    table.string('account_number', 50).nullable();
    table.string('ifsc_code', 20).nullable();
    table.string('bank_name', 255).nullable();
    table.string('account_type', 50).nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // 4. Table: employee_documents
  await knex.schema.createTable('employee_documents', (table) => {
    table.string('id', 36).primary();
    table.string('employee_id', 36).notNullable()
      .references('id').inTable('employees').onDelete('CASCADE');
    table.string('doc_type', 100).nullable(); // 'cv', 'aadhaar', 'pan', 'other'
    table.text('file_url').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // 5. Table: projects
  await knex.schema.createTable('projects', (table) => {
    table.string('id', 36).primary();
    table.string('name', 255).notNullable();
    table.text('description').nullable();
    table.string('company_id', 36).notNullable()
      .references('id').inTable('companies').onDelete('CASCADE');
    table.enum('status', ['active', 'completed', 'on_hold']).defaultTo('active');
    table.date('due_date').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // 6. Table: tasks
  await knex.schema.createTable('tasks', (table) => {
    table.string('id', 36).primary();
    table.string('title', 500).notNullable();
    table.text('description').nullable();
    table.string('company_id', 36).notNullable()
      .references('id').inTable('companies');
    table.string('assigned_to_id', 36).nullable()
      .references('id').inTable('employees');
    table.string('assigned_to_name', 255).nullable();
    table.string('created_by_id', 36).nullable();
    table.string('created_by_name', 255).nullable();
    table.string('project_id', 36).nullable()
      .references('id').inTable('projects');
    table.string('project_name', 255).nullable();
    table.enum('task_type', ['company', 'self']).defaultTo('company');
    table.enum('status', ['pending', 'on_review', 'accepted', 'in_progress', 'completed', 'rejected']).defaultTo('pending');
    table.enum('verification_status', ['pending_verification', 'approved', 'rejected', 'not_required']).defaultTo('not_required');
    table.enum('priority', ['low', 'medium', 'high', 'critical']).defaultTo('medium');
    table.string('category', 100).nullable();
    table.string('department', 100).nullable();
    table.decimal('estimated_hours', 6, 2).defaultTo(0);
    table.decimal('hours_worked', 6, 2).defaultTo(0);
    table.decimal('submitted_hours', 6, 2).defaultTo(0);
    table.text('admin_comment').nullable();
    table.date('deadline').nullable();
    table.timestamp('completed_at').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());

    // Indexes
    table.index(['company_id'], 'idx_task_company');
    table.index(['assigned_to_id'], 'idx_task_assigned');
    table.index(['status'], 'idx_task_status');
    table.index(['task_type', 'verification_status'], 'idx_task_type');
  });

  // 7. Table: attendance
  await knex.schema.createTable('attendance', (table) => {
    table.string('id', 36).primary();
    table.string('employee_id', 36).notNullable()
      .references('id').inTable('employees');
    table.string('employee_name', 255).nullable();
    table.string('company_id', 36).notNullable()
      .references('id').inTable('companies');
    table.date('date').notNullable();
    table.enum('status', ['present', 'half_day', 'absent', 'leave', 'not_assigned']).defaultTo('absent');
    table.integer('task_count').defaultTo(0);
    table.integer('completed_task_count').defaultTo(0);
    table.decimal('total_hours', 6, 2).defaultTo(0);
    table.string('source', 50).defaultTo('task_activity');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());

    // Unique Constraint
    table.unique(['employee_id', 'date'], { indexName: 'uniq_emp_date' });

    // Indexes
    table.index(['employee_id', 'date'], 'idx_att_emp_date');
    table.index(['company_id', 'date'], 'idx_att_company');
  });

  // 8. Table: attendance_task_hours
  await knex.schema.createTable('attendance_task_hours', (table) => {
    table.string('id', 36).primary();
    table.string('attendance_id', 36).notNullable()
      .references('id').inTable('attendance').onDelete('CASCADE');
    table.string('task_id', 36).notNullable()
      .references('id').inTable('tasks');
    table.decimal('hours', 6, 2).defaultTo(0);
  });

  // 9. Table: leave_requests
  await knex.schema.createTable('leave_requests', (table) => {
    table.string('id', 36).primary();
    table.string('employee_id', 36).notNullable()
      .references('id').inTable('employees');
    table.string('employee_name', 255).nullable();
    table.string('employee_email', 255).nullable();
    table.enum('leave_type', ['sick', 'casual', 'earned', 'unpaid']).defaultTo('casual');
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    table.text('reason').nullable();
    table.enum('status', ['pending', 'approved', 'rejected']).defaultTo('pending');
    table.text('admin_comment').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());

    // Indexes
    table.index(['employee_id'], 'idx_leave_emp');
    table.index(['status'], 'idx_leave_status');
  });

  // 10. Table: verification_requests
  await knex.schema.createTable('verification_requests', (table) => {
    table.string('id', 36).primary();
    table.string('task_id', 36).notNullable()
      .references('id').inTable('tasks');
    table.string('task_title', 500).nullable();
    table.string('employee_id', 36).notNullable()
      .references('id').inTable('employees');
    table.string('employee_name', 255).nullable();
    table.string('company_id', 36).notNullable()
      .references('id').inTable('companies');
    table.decimal('hours', 6, 2).defaultTo(0);
    table.enum('status', ['pending', 'approved', 'rejected']).defaultTo('pending');
    table.enum('type', ['task_hours', 'employee_task']).defaultTo('task_hours');
    table.text('admin_comment').nullable();
    table.timestamp('reviewed_at').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());

    // Indexes
    table.index(['company_id', 'status'], 'idx_verif_company');
    table.index(['employee_id'], 'idx_verif_emp');
  });

  // 11. Table: notifications
  await knex.schema.createTable('notifications', (table) => {
    table.string('id', 36).primary();
    table.string('user_id', 36).notNullable();
    table.enum('user_role', ['admin', 'employee']).defaultTo('employee');
    table.string('title', 500).nullable();
    table.text('body').nullable();
    table.string('type', 100).nullable();
    table.boolean('is_read').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());

    // Indexes
    table.index(['user_id', 'is_read'], 'idx_notif_user');
  });

  // 12. Table: audit_logs
  await knex.schema.createTable('audit_logs', (table) => {
    table.string('id', 36).primary();
    table.string('action', 255).notNullable();
    table.string('performed_by', 36).nullable();
    table.string('performed_by_name', 255).nullable();
    table.string('target_user_id', 36).nullable();
    table.string('target_user_name', 255).nullable();
    table.text('details').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());

    // Indexes
    table.index(['performed_by'], 'idx_audit_company');
    table.index(['created_at'], 'idx_audit_time');
  });

  // 13. Table: refresh_tokens
  await knex.schema.createTable('refresh_tokens', (table) => {
    table.string('id', 36).primary();
    table.string('user_id', 36).notNullable();
    table.enum('user_role', ['admin', 'employee']).nullable();
    table.string('token_hash', 255).notNullable();
    table.timestamp('expires_at').notNullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function(knex) {
  // Drop tables in reverse order of foreign key dependency
  await knex.schema.dropTableIfExists('refresh_tokens');
  await knex.schema.dropTableIfExists('audit_logs');
  await knex.schema.dropTableIfExists('notifications');
  await knex.schema.dropTableIfExists('verification_requests');
  await knex.schema.dropTableIfExists('leave_requests');
  await knex.schema.dropTableIfExists('attendance_task_hours');
  await knex.schema.dropTableIfExists('attendance');
  await knex.schema.dropTableIfExists('tasks');
  await knex.schema.dropTableIfExists('projects');
  await knex.schema.dropTableIfExists('employee_documents');
  await knex.schema.dropTableIfExists('employee_bank_accounts');
  await knex.schema.dropTableIfExists('employees');
  await knex.schema.dropTableIfExists('companies');
};
