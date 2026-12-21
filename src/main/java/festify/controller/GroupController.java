package festify.controller;

import festify.dto.AdminBreakdownResponse;
import festify.dto.AdminTrackingResponse;
import festify.dto.CreateGroupRequest;
import festify.dto.GroupMemberResponse;
import festify.dto.GroupResponse;
import festify.dto.MessageResponse;
import festify.service.GroupService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/groups")
public class GroupController {

    private final GroupService groupService;

    public GroupController(GroupService groupService) {
        this.groupService = groupService;
    }

    // 1. Create Group
    @PostMapping
    public ResponseEntity<GroupResponse> createGroup(
            @RequestBody CreateGroupRequest request,
            Authentication authentication) {

        String userEmail = authentication.getName();
        GroupResponse response = groupService.createGroup(request, userEmail);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // 2. Get My Groups (or Search via optional ?q= query param)
    @GetMapping("/my-groups")
    public ResponseEntity<List<GroupResponse>> getMyGroups(
            @RequestParam(name = "q", required = false) String query,
            Authentication authentication) {

        String userEmail = authentication.getName();

        List<GroupResponse> groups = (query != null && !query.trim().isEmpty())
                ? groupService.searchMyGroups(userEmail, query)
                : groupService.getMyGroups(userEmail);

        return ResponseEntity.ok(groups);
    }

    // 3. Dedicated Search Endpoint (optional direct call)
    @GetMapping("/search")
    public ResponseEntity<List<GroupResponse>> searchMyGroups(
            @RequestParam(name = "q", defaultValue = "") String query,
            Authentication authentication) {

        String userEmail = authentication.getName();
        List<GroupResponse> groups = groupService.searchMyGroups(userEmail, query);

        return ResponseEntity.ok(groups);
    }
 // 4. Get Single Group Details (Name + Logged-in User Role)
    @GetMapping("/{groupId}")
    public ResponseEntity<GroupResponse> getGroupDetails(
            @PathVariable Long groupId,
            Authentication authentication) {

        String userEmail = authentication.getName();
        GroupResponse response = groupService.getGroupDetails(groupId, userEmail);

        return ResponseEntity.ok(response);
    }
    @PatchMapping("/{groupId}")
    public ResponseEntity<GroupResponse> updateGroupName(
            @PathVariable Long groupId,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        String groupName = body != null ? body.get("groupName") : null;
        return ResponseEntity.ok(groupService.updateGroupName(groupId, groupName, authentication.getName()));
    }

    @GetMapping("/{groupId}/members")
    public ResponseEntity<List<GroupMemberResponse>> getGroupMembers(
            @PathVariable Long groupId,
            Authentication authentication) {
        return ResponseEntity.ok(groupService.getGroupMembers(groupId, authentication.getName()));
    }

    @PostMapping("/{groupId}/members")
    public ResponseEntity<List<GroupMemberResponse>> addGroupMembers(
            @PathVariable Long groupId,
            @RequestBody Map<String, List<Long>> body,
            Authentication authentication) {
        List<Long> memberIds = body != null ? body.get("memberIds") : List.of();
        return ResponseEntity.ok(groupService.addGroupMembers(groupId, memberIds, authentication.getName()));
    }

    @PatchMapping("/{groupId}/members/{targetUserId}/role")
    public ResponseEntity<GroupMemberResponse> updateMemberRole(
            @PathVariable Long groupId,
            @PathVariable Long targetUserId,
            @RequestBody Map<String, String> body,
            Authentication authentication) {
        String role = body != null ? body.get("role") : null;
        return ResponseEntity.ok(groupService.updateMemberRole(groupId, targetUserId, role, authentication.getName()));
    }

    @DeleteMapping("/{groupId}/members/{targetUserId}")
    public ResponseEntity<MessageResponse> removeMember(
            @PathVariable Long groupId,
            @PathVariable Long targetUserId,
            Authentication authentication) {
        groupService.removeMember(groupId, targetUserId, authentication.getName());
        return ResponseEntity.ok(new MessageResponse("Member removed from group"));
    }

    @DeleteMapping("/{groupId}/leave")
    public ResponseEntity<MessageResponse> leaveGroup(
            @PathVariable Long groupId,
            Authentication authentication) {
        groupService.leaveGroup(groupId, authentication.getName());
        return ResponseEntity.ok(new MessageResponse("You left the group"));
    }
    @GetMapping("/{groupId}/admin-tracking")
    public ResponseEntity<List<AdminTrackingResponse>> getAdminTracking(
            @PathVariable Long groupId,
            Authentication authentication) {
        return ResponseEntity.ok(groupService.getAdminTracking(groupId, authentication.getName()));
    }

    @GetMapping("/{groupId}/admin-tracking/{adminUserId}")
    public ResponseEntity<AdminBreakdownResponse> getAdminBreakdown(
            @PathVariable Long groupId,
            @PathVariable Long adminUserId,
            Authentication authentication) {
        return ResponseEntity.ok(groupService.getAdminBreakdown(groupId, adminUserId, authentication.getName()));
    }
    
    @PostMapping("/{groupId}/settle")
    public ResponseEntity<MessageResponse> settleGroupCycle(
            @PathVariable Long groupId,
            Authentication authentication) {
        groupService.settleAndResetMonth(groupId, authentication.getName());
        return ResponseEntity.ok(new MessageResponse("Cycle settled and PDF emailed to members"));
    }
    
    @DeleteMapping("/{groupId}/dashboard-delete")
    public ResponseEntity<MessageResponse> deleteGroupFromDashboard(
            @PathVariable Long groupId,
            Authentication authentication) {
        String action = groupService.deleteGroupFromDashboard(groupId, authentication.getName());
        return ResponseEntity.ok(new MessageResponse(action));
    }
}