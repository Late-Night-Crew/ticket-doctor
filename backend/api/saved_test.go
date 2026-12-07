package api

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"ticketdoctor/services"
)

func TestSavedTicketEndpoints(t *testing.T) {
	a, match := newDataAPI(t)
	const ticketID = "0b6f3c2e-6a1d-4b8e-9f1a-2c3d4e5f6a7b"
	if res := call(t, a, "POST", "/api/tickets/analyse",
		`{"ticket_id":"`+ticketID+`","origin":"manual","legs":[{"match_id":"`+match+`","market":"HOME_WIN"}]}`, nil); res.StatusCode != 200 {
		t.Fatalf("analyse: %d", res.StatusCode)
	}

	var saved struct {
		ID     string
		Status string
		Legs   []struct {
			Original struct{ Market, Outcome string }
		}
	}
	res := call(t, a, "POST", "/api/saved", `{"ticket_id":"`+ticketID+`"}`, &saved)
	if res.StatusCode != 200 || len(saved.ID) != 22 || saved.Status != "pending" || len(saved.Legs) != 1 ||
		saved.Legs[0].Original.Market != "HOME_WIN" || saved.Legs[0].Original.Outcome != "pending" {
		t.Fatalf("save: %d %+v", res.StatusCode, saved)
	}
	if cc := res.Header.Get("Cache-Control"); !strings.Contains(cc, "no-store") {
		t.Fatalf("Cache-Control = %q", cc)
	}

	if res := call(t, a, "GET", "/api/saved/"+saved.ID, "", nil); res.StatusCode != 200 {
		t.Fatalf("open link: %d", res.StatusCode)
	}
	var list []map[string]any
	if call(t, a, "GET", "/api/saved?ids="+saved.ID+",AAAAAAAAAAAAAAAAAAAAAA", "", &list); len(list) != 1 || list[0]["legs"] != nil {
		t.Fatalf("list: %v", list)
	}
	var p problem
	if res := call(t, a, "GET", "/api/saved/nope", "", &p); res.StatusCode != 404 || !strings.Contains(p.Detail, "90 days") {
		t.Fatalf("unknown link: %d %q", res.StatusCode, p.Detail)
	}
	if res := call(t, a, "DELETE", "/api/saved/"+saved.ID, `{"ticket_id":"another-ticket-id"}`, nil); res.StatusCode != 404 {
		t.Fatalf("delete with the wrong ticket: %d", res.StatusCode)
	}
	if res := call(t, a, "DELETE", "/api/saved/"+saved.ID, `{"ticket_id":"`+ticketID+`"}`, nil); res.StatusCode != 204 {
		t.Fatalf("delete: %d", res.StatusCode)
	}
}

func TestCommunitySharingIsOptInAndLockedAtKickoff(t *testing.T) {
	a, match := newDataAPI(t)
	const ticketID = "7b6f3c2e-6a1d-4b8e-9f1a-2c3d4e5f6a7b"
	if res := call(t, a, "POST", "/api/tickets/analyse",
		`{"ticket_id":"`+ticketID+`","origin":"manual","legs":[{"match_id":"`+match+`","market":"HOME_WIN"}]}`, nil); res.StatusCode != 200 {
		t.Fatalf("analyse: %d", res.StatusCode)
	}

	var flags map[string]bool
	if res := call(t, a, "GET", "/api/features", "", &flags); res.StatusCode != 200 || flags["community_tickets"] {
		t.Fatalf("default features: %d %+v", res.StatusCode, flags)
	}
	if res := call(t, a, "POST", "/api/saved", `{"ticket_id":"`+ticketID+`","community_share":true}`, nil); res.StatusCode != 422 {
		t.Fatalf("sharing while disabled: %d", res.StatusCode)
	}

	if err := services.NewFeatureService(a.deps.Pool).Set(context.Background(), services.CommunityTickets, true); err != nil {
		t.Fatal(err)
	}
	var saved struct {
		ID              string `json:"id"`
		CommunityShared bool   `json:"community_shared"`
	}
	if res := call(t, a, "POST", "/api/saved", `{"ticket_id":"`+ticketID+`","community_share":true}`, &saved); res.StatusCode != 200 ||
		len(saved.ID) != 22 || !saved.CommunityShared {
		t.Fatalf("opt-in save: %d %+v", res.StatusCode, saved)
	}

	var community services.CommunityResponse
	if res := call(t, a, "GET", "/api/community", "", &community); res.StatusCode != 200 ||
		community.TotalShared != 1 || community.Pending != 1 || len(community.Tickets) != 1 {
		t.Fatalf("community list: %d %+v", res.StatusCode, community)
	}
	if community.Tickets[0].Summary.RiskBand == "" || community.Tickets[0].Legs[0].RiskBand == "" {
		t.Fatalf("community ticket is missing risk ratings: %+v", community.Tickets[0])
	}
	var older services.CommunityResponse
	if res := call(t, a, "GET", "/api/community?offset=1", "", &older); res.StatusCode != 200 ||
		older.TotalShared != 1 || len(older.Tickets) != 0 || older.HasMore {
		t.Fatalf("community older page: %d %+v", res.StatusCode, older)
	}
	if res := call(t, a, "GET", "/api/community?offset=-1", "", nil); res.StatusCode != 422 {
		t.Fatalf("negative community offset: %d", res.StatusCode)
	}
	raw, err := json.Marshal(community.Tickets[0])
	if err != nil {
		t.Fatal(err)
	}
	for _, privateField := range []string{`"origin"`, `"ticket_id"`, `"odds"`, `"estimate"`, `"suggestions"`} {
		if strings.Contains(string(raw), privateField) {
			t.Fatalf("community ticket leaked %s: %s", privateField, raw)
		}
	}

	sharingURL := "/api/saved/" + saved.ID + "/community"
	if res := call(t, a, "PUT", sharingURL, `{"ticket_id":"another-ticket-id","community_share":false}`, nil); res.StatusCode != 404 {
		t.Fatalf("withdraw with wrong ticket id: %d", res.StatusCode)
	}
	if res := call(t, a, "PUT", sharingURL, `{"ticket_id":"`+ticketID+`","community_share":false}`, nil); res.StatusCode != 204 {
		t.Fatalf("withdraw sharing before kickoff: %d", res.StatusCode)
	}
	if res := call(t, a, "GET", "/api/community", "", &community); res.StatusCode != 200 || community.TotalShared != 0 {
		t.Fatalf("withdrawn ticket still listed: %d %+v", res.StatusCode, community)
	}
	if res := call(t, a, "PUT", sharingURL, `{"ticket_id":"`+ticketID+`","community_share":true}`, nil); res.StatusCode != 204 {
		t.Fatalf("share again before kickoff: %d", res.StatusCode)
	}
	if _, err := a.deps.Pool.Exec(context.Background(), `UPDATE matches SET kickoff = $2 WHERE id = $1`, match, now); err != nil {
		t.Fatal(err)
	}
	if res := call(t, a, "PUT", sharingURL, `{"ticket_id":"`+ticketID+`","community_share":false}`, nil); res.StatusCode != 422 {
		t.Fatalf("change shared ticket after kickoff: %d", res.StatusCode)
	}
	if res := call(t, a, "GET", "/api/community", "", &community); res.StatusCode != 200 || community.TotalShared != 1 {
		t.Fatalf("shared ticket disappeared after kickoff: %d %+v", res.StatusCode, community)
	}
}
