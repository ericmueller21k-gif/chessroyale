/* No tablebases here: Ubuntu's Ethereal was built against an older Fathom whose names are gone. TB_LARGEST stays 0, so these are never asked. */
unsigned TB_LARGEST = 0;
int tb_init_impl(const char *p) { (void)p; return 1; }
unsigned tb_probe_wdl_impl() { return 0xFFFFFFFFu; }
unsigned tb_probe_root_impl() { return 0xFFFFFFFFu; }
