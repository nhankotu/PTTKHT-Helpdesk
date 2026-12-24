package com.helpdesk.modules.routing.service;

import com.helpdesk.modules.routing.entity.AssignmentHistory;
import com.helpdesk.modules.routing.repository.AssignmentHistoryRepository;
import org.springframework.stereotype.Service;

@Service
public class AssignmentLog {
    private final AssignmentHistoryRepository history;

    public AssignmentLog(AssignmentHistoryRepository history) {
        this.history = history;
    }

    public void record(AssignmentHistory assignment) {
        history.save(assignment);
    }
}
