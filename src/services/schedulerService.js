// src/services/schedulerService.js

const getSupabaseClient = require('../utils/supabaseClient');

const schedulerService = {
  /**
   * Publishes scheduled podcasts that are due
   * @returns {Promise<void>}
   */
  publishScheduledPodcasts: async () => {
    try {
      const supabase = getSupabaseClient();
      const now = new Date().toISOString();

      // Find all scheduled podcasts that are due
      const { data: scheduledPodcasts, error } = await supabase
        .from('podcasts')
        .select('podcast_id, title, scheduled_at')
        .eq('status', 'scheduled')
        .lte('scheduled_at', now);

      if (error) {
        // Check if it's a network connectivity issue
        if (error.message && error.message.includes('fetch failed')) {
          console.warn('⚠️  Database connection unavailable - skipping scheduled podcast check');
          return;
        }
        console.error('Error fetching scheduled podcasts:', {
          message: error.message,
          code: error.code,
          details: error.details
        });
        return;
      }

    


      // Update each podcast to published status
      for (const podcast of scheduledPodcasts) {
        const { error: updateError } = await supabase
          .from('podcasts')
          .update({
            status: 'published',
            published_at: podcast.scheduled_at,
            scheduled_at: null
          })
          .eq('podcast_id', podcast.podcast_id);

        if (updateError) {
          console.error(`Error publishing podcast ${podcast.podcast_id}:`, updateError);
        } else {
          console.log(`Published podcast: ${podcast.title}`);
        }
      }
    } catch (error) {
      // Handle network and other unexpected errors gracefully
      if (error.message && error.message.includes('fetch failed')) {
        console.warn('⚠️  Network connectivity issue - scheduled podcast service temporarily unavailable');
      } else {
        console.error('Error in publishScheduledPodcasts:', {
          message: error.message,
          stack: error.stack,
          name: error.name
        });
      }
    }
  },

  /**
   * Starts the scheduler to check for scheduled podcasts every minute
   */
  startScheduler: () => {
    console.log('📅 Starting scheduled podcast service...');
    
    // Check every minute for scheduled podcasts
    setInterval(async () => {
      await schedulerService.publishScheduledPodcasts();
    }, 60000); // 60 seconds

    // Also check immediately on startup with a delay to allow server to fully initialize
    setTimeout(async () => {
      console.log('🔍 Performing initial scheduled podcast check...');
      await schedulerService.publishScheduledPodcasts();
    }, 5000); // 5 second delay
  }
};

module.exports = schedulerService;